# CIRISGUI

This sub-project provides a unified user interface and API runtime for the CIRIS agent.

[![Build and Test](https://github.com/CIRISAI/CIRISGUI/actions/workflows/build.yml/badge.svg)](https://github.com/CIRISAI/CIRISGUI/actions/workflows/build.yml)

## Structure

- **apps/agui** – Next.js 14 frontend using the CIRIS SDK
- **apps/ciris-api** – Wrapper around the Python API runtime
- **docker/** – Dockerfiles and compose setup
- **scripts/start.sh** – Local development bootstrap

## Development

1. Install dependencies using `pnpm install` within `apps/agui` and `poetry install` in `apps/ciris-api`.
2. Run `./scripts/start.sh` to launch both the API (port 8080) and web UI (port 3000).

Environment variables:
- `OPENAI_API_KEY` – required by the agent runtime.
- `CIRIS_API_BASE_URL` – base URL for the API (used by the frontend).

## Production

Build the Docker images and start using `docker-compose` inside the `docker/` directory.

## License and ethical use

CIRISGUI is licensed under the **GNU AGPL-3.0** (see `LICENSE`). This project is intended
for **ethical use cases only**, as understood by the
[CIRIS Constitution](https://github.com/CIRISAI/CIRISConstitution). We state precisely how
that intention binds, because pretending a copyright license can carry it would be false:

- **The code license is pure AGPL-3.0, with no added restrictions.** The AGPL grants its
  freedoms without discrimination by field of use, and its terms (§7, §10) do not permit
  bolting an ethics clause onto it; a license modified to do so would no longer be the AGPL
  and would be incompatible with the ecosystem this project belongs to. The AGPL's network
  copyleft is itself the structural safeguard we rely on most: anyone operating a modified
  CIRISGUI as a service must offer its source to that service's users.
- **The name is where the ethics gate is enforceable.** "CIRISGUI" and the CIRIS marks
  (CIRIS is a trademark of CIRIS L3C) may be used only by deployments consistent with the
  CIRIS Constitution. Forks are welcome under the AGPL; calling an unethical deployment by
  this project's name is not.
- **The community is governed by the Constitution.** Contribution, maintainer support,
  partnership, and any commercial licensing beyond the AGPL are extended only to
  Constitution-aligned uses, at the maintainers' discretion.

If your use case needs a grant the AGPL does not give, the ethical-use review IS the
licensing conversation: contact the maintainers.
