# bench-id

Server benchmark script focused on Indonesia and Asia networks.
Based on [Teddysun's Bench.sh](https://teddysun.com/444.html), updated for reliability, cleaner output, and Indonesia/Asia routing tests.

## Quick Run

Using `curl`:

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash
```

Using `wget`:

```bash
wget -qO- https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash
```

Run with options:

```bash
curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --fast
```

## Options

| Flag | Description |
| --- | --- |
| `--no-io` | Skip the Disk I/O benchmark |
| `--no-speed` | Skip the Network Speedtest benchmark |
| `--fast` | Faster run (1 Disk I/O pass of 256 MB, fewer speedtest retries) |
| `--no-color` | Disable ANSI color output |
| `-v`, `--version` | Show version information |
| `-h`, `--help` | Show usage help |

## What It Tests

- **System Info**: CPU model/cores/cache/flags (`AES-NI`, `VM-x/AMD-V`), disk usage, RAM & swap, uptime, load average, OS, architecture, kernel, virtualization, TCP congestion control, and ISP/location lookup (without printing your raw IP).
- **Disk I/O**: Writes directly to the current directory (avoiding `tmpfs`/RAM disk bias), checks available free space before running, and accurately averages speeds across `B/s`, `kB/s`, `MB/s`, `GB/s`, and `TB/s`.
- **Network Speedtest**: Uses the official Ookla Speedtest CLI (downloaded into a temporary directory and cleaned up automatically) with CSV parsing across:
  - Auto (Nearest)
  - Jakarta (`64184`)
  - Jakarta 2 (`18201`)
  - Surabaya (`4302`)
  - Medan (`40895`)
  - Makassar (`72796`)
  - Singapore (`13623`)
  - Tokyo (`21569`)

## Requirements

- Linux with `bash`
- `curl` or `wget`
- `tar`, `awk`, `df`, `dd`
- Optional: `free`, `lscpu`, `systemd-detect-virt`

## Credits

- Original concept by [Teddysun](https://teddysun.com/444.html)
- Maintained by [pimpiTheCat](https://github.com/pimpithecat/bench-id)
