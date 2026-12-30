FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY MasterPiano.Api/MasterPiano.Api.csproj MasterPiano.Api/
RUN dotnet restore MasterPiano.Api
COPY MasterPiano.Api/ MasterPiano.Api/
RUN dotnet publish MasterPiano.Api -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app ./
# Le volume des clés reprend ces droits à sa création.
RUN mkdir /keys && chown app:app /keys
ENV DataProtection__KeysPath=/keys
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "MasterPiano.Api.dll"]
