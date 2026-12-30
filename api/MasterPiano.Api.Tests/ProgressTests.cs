using System.Net;
using System.Net.Http.Json;
using System.Text;
using MasterPiano.Api.Auth;
using MasterPiano.Api.Progress;

namespace MasterPiano.Api.Tests;

public sealed class ProgressTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private static readonly Guid Computer = Guid.NewGuid();
    private static readonly Guid Phone = Guid.NewGuid();

    private static DeviceProgress Nothing(Account account, Guid device) => new(account.Id, device, [], [], []);

    private static async Task<MergedProgress> SaveAsync(HttpClient browser, DeviceProgress progress)
    {
        var response = await browser.PutAsJsonAsync("/api/progress", progress);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<MergedProgress>())!;
    }

    [Fact]
    public async Task The_latest_lesson_change_wins_in_any_order()
    {
        var (browser, account) = await api.NewUserAsync();
        var sent = Nothing(account, Computer);

        await SaveAsync(browser, sent with { Done = new() { ["touches"] = new(true, 200), ["mains"] = new(true, 50) } });
        var merged = await SaveAsync(browser, sent with { Done = new() { ["touches"] = new(false, 100), ["mains"] = new(false, 60) } });

        Assert.Equal(new LessonState(true, 200), merged.Done["touches"]);
        Assert.Equal(new LessonState(false, 60), merged.Done["mains"]);
    }

    [Fact]
    public async Task Scores_add_up_between_devices_and_survive_repeats()
    {
        var (browser, account) = await api.NewUserAsync();
        var computer = Nothing(account, Computer) with { Ex = new() { ["lecture"] = new(8, 10) } };
        var phone = Nothing(account, Phone) with { Ex = new() { ["lecture"] = new(3, 5), ["rythme"] = new(1, 1) } };

        await Task.WhenAll(Enumerable.Range(0, 6).Select(i => SaveAsync(browser, i % 2 == 0 ? computer : phone)));
        await SaveAsync(browser, computer with { Ex = new() { ["lecture"] = new(2, 3) } });
        var merged = await SaveAsync(browser, computer);

        Assert.Equal(new Score(8, 10), merged.Mine["lecture"]);
        Assert.Equal(new Score(3, 5), merged.Others["lecture"]);
        Assert.Equal(new Score(1, 1), merged.Others["rythme"]);
        var read = await browser.GetFromJsonAsync<MergedProgress>($"/api/progress?device={Phone}");
        Assert.Equal(new Score(8, 10), read!.Others["lecture"]);
    }

    [Fact]
    public async Task The_latest_weak_items_win()
    {
        var (browser, account) = await api.NewUserAsync();
        var sent = Nothing(account, Computer);

        await SaveAsync(browser, sent with { Weak = new() { ["lecture"] = new(new() { ["{\"n\":\"C4\"}"] = 4 }, 20) } });
        var merged = await SaveAsync(browser, sent with { Weak = new() { ["lecture"] = new(new() { ["\"D4\""] = 2 }, 10) } });

        Assert.Equal(20, merged.Weak["lecture"].T);
        Assert.Equal(4, Assert.Single(merged.Weak["lecture"].Items).Value);
    }

    [Fact]
    public async Task A_clock_running_ahead_does_not_freeze_a_lesson()
    {
        var (browser, account) = await api.NewUserAsync();
        var sent = Nothing(account, Computer);

        var merged = await SaveAsync(browser, sent with { Done = new() { ["touches"] = new(true, long.MaxValue) } });

        Assert.True(merged.Done["touches"].T <= DateTimeOffset.UtcNow.AddMinutes(6).ToUnixTimeMilliseconds());
    }

    [Fact]
    public async Task Each_account_sees_only_its_own_progress()
    {
        var (first, owner) = await api.NewUserAsync();
        var (second, other) = await api.NewUserAsync();
        await SaveAsync(first, Nothing(owner, Computer) with { Done = new() { ["touches"] = new(true, 1) } });

        Assert.Empty((await SaveAsync(second, Nothing(other, Computer))).Done);
        var mixed = await second.PutAsJsonAsync("/api/progress", Nothing(owner, Computer));
        Assert.Equal(HttpStatusCode.Conflict, mixed.StatusCode);
    }

    [Theory]
    [InlineData("""{"done":{"Pas Bon":{"v":true,"t":1}},"ex":{},"weak":{}}""")]
    [InlineData("""{"done":{"touches":null},"ex":{},"weak":{}}""")]
    [InlineData("""{"done":{"touches":{"v":true,"t":-1}},"ex":{},"weak":{}}""")]
    [InlineData("""{"done":{},"ex":{"lecture":{"ok":3,"n":2}},"weak":{}}""")]
    [InlineData("""{"done":{},"ex":{"lecture":{"ok":-1,"n":2}},"weak":{}}""")]
    [InlineData("""{"done":{},"ex":{},"weak":{"lecture":{"items":{"a":7},"t":1}}}""")]
    [InlineData("""{"done":{},"ex":{},"weak":{"lecture":{"items":{"\u0000":1},"t":1}}}""")]
    [InlineData("""{"done":{},"ex":{},"weak":{"lecture":null}}""")]
    [InlineData("""{"done":{},"ex":{}}""")]
    public async Task Unexpected_data_is_refused(string progress)
    {
        var (browser, account) = await api.NewUserAsync();
        var json = $$"""{"user":"{{account.Id}}","device":"{{Computer}}",{{progress[1..]}}""";

        var response = await browser.PutAsync("/api/progress", new StringContent(json, Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task An_account_cannot_fill_the_database()
    {
        var (browser, account) = await api.NewUserAsync();
        Dictionary<string, LessonState> Lessons(string prefix) =>
            Enumerable.Range(0, 150).ToDictionary(i => $"{prefix}-{i}", _ => new LessonState(true, 1));
        await SaveAsync(browser, Nothing(account, Computer) with { Done = Lessons("a") });

        var response = await browser.PutAsJsonAsync("/api/progress", Nothing(account, Computer) with { Done = Lessons("b") });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(150, (await SaveAsync(browser, Nothing(account, Computer))).Done.Count);
    }
}
