# bench-id

Server benchmark script focused on Indonesia and Asia networks.
Based on [Teddysun's Bench.sh](https://teddysun.com/444.html), updated for safety, accuracy, and reliability.

## Quick Run

Using `curl`:

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash
```

Using `wget`:

```bash
wget -qO- https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash
```

## Examples

Run with multi-node Ookla tests (`curl`):

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --ookla
```

Upload a shareable web report to `https://bench.pimpi.casa`:

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --share
```

Save clean report output to a local file:

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --save report.txt
```

Run with multi-node Ookla tests (`wget`):

```bash
wget -qO- https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --ookla
```

Combine multiple flags (fast mode, skip Disk I/O, include Ookla):

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --fast --no-io --ookla
```

Run locally from a cloned repository:

```bash
./bench-indo.sh --ookla
./bench-indo.sh --fast --no-color
./bench-indo.sh --help
```

## Options

| Flag | Description |
| --- | --- |
| `--ookla` | Also run multi-node Indonesia & Asia Speedtest via Ookla CLI |
| `--share` | Upload structured report to the web viewer (`bench.pimpi.casa`) and print a shareable link |
| `--save [file]` | Save clean ANSI-free report output to a local file |
| `--no-io` | Skip the Disk I/O benchmark |
| `--no-speed` | Skip the Network Speedtest benchmark |
| `--fast` | Faster run (1 Disk I/O pass of 256 MB, smaller Cloudflare payload) |
| `--no-color` | Disable ANSI color output |
| `-v`, `--version` | Show version information |
| `-h`, `--help` | Show usage help |

## What It Tests

- **System Info**: CPU model/cores/cache/flags (`AES-NI`, `VM-x/AMD-V`), disk usage with inode percentage (when supported by filesystem) and storage type (`NVMe`/`SSD`/`HDD`), RAM & swap (including `Avail`), uptime, load average, OS, architecture, kernel, virtualization, TCP congestion control, NTP sync status, IPv4/IPv6 connectivity, and ISP/location lookup (without printing your raw IP).
- **Disk I/O**: Writes directly to the current directory (avoiding `tmpfs`/RAM disk bias), checks available free space before running, and accurately averages sequential write speeds across `B/s`, `kB/s`, `MB/s`, `GB/s`, and `TB/s`. Optionally runs a 4K random read/write (70/30) IOPS benchmark if `fio` is installed.
- **Regional Latency**: Fast, unauthenticated TCP RTT matrix (median of 3 probes, no Ookla rate limit) to Cloudflare DNS, Google DNS, AWS Jakarta, AWS Singapore, AWS Hong Kong, and AWS Tokyo.
- **Network Speedtest (Cloudflare primary)**: Runs over HTTPS via `speed.cloudflare.com` with no third-party binary download, high limits, and accurate TCP RTT latency (reporting the connected Cloudflare PoP, such as `CGK` or `SIN`).
- **Multi-Node Speedtest (optional `--ookla`)**: Uses the official Ookla Speedtest CLI inside a temporary directory (auto-cleaned) with verified primary/backup server IDs, real server name reporting, instant failover on `NoServersException`, and graceful stop on IP rate limits across:
  - Jakarta (`77276`, backup `12807`, `21643`)
  - Surabaya (`788`, backup `61853`)
  - Makassar (`72796`, backup `10730`)
  - Medan (`76708`, backup `76506`)
  - Singapore (`13623`)
  - Tokyo (`48463`)
  - Hong Kong (`32155`)

## Web Viewer

Shareable reports uploaded via `--share` are hosted on Cloudflare Workers + D1 at `https://bench.pimpi.casa` (source code in [`worker/worker.js`](worker/worker.js)).
Each report is available in three formats:

- HTML viewer: `https://bench.pimpi.casa/r/<id>`
- Plain text: `https://bench.pimpi.casa/r/<id>/raw`
- JSON data: `https://bench.pimpi.casa/r/<id>/json`

You can point `--share` at your own instance by setting the `BENCH_SHARE_URL` environment variable.

## Requirements

- Linux with `bash`
- `curl` (recommended for Cloudflare upload/download/RTT) or `wget`
- `tar`, `awk`, `df`, `dd`, `sort`
- Optional: `free`, `lscpu`, `systemd-detect-virt`

## Credits

- Original concept by [Teddysun](https://teddysun.com/444.html)
- Maintained by [pimpiTheCat](https://github.com/pimpithecat/bench-id)
