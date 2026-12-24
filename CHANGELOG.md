# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-09

### Added

- First version of the LIVISI Smart Home integration: local connection to the SHC (port 8080, no cloud), with real-time updates from its event stream and automatic reconnection.
- Devices: plugs and switches, thermostats (target temperature, temperature, humidity), window/door sensors, shutters (position) and wall transmitters (buttons).
- Scene triggers: window/door opened or closed, device lost or found, wall button pressed.
- Scene actions: set a thermostat temperature, set a shutter position, refresh the SHC devices.
- Dashboard widget "SHC status" and a "Test the connection" button in the configuration.
- Manifest texts and user documentation in English, French, German and Spanish; new cover image.

### Changed

- The integration SDK is already at its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo weather example and their manifest entries, tests and documentation from the template.

[Unreleased]: https://github.com/gboulvin/gladys-livisi-smart-home/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-livisi-smart-home/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-livisi-smart-home/releases/tag/v1.1.0
