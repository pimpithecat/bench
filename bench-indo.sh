#!/usr/bin/env bash
#
# Bench Indo Edition (v2026.12)
# Author: pimpiTheCat
# Inspired by Teddysun (https://teddysun.com/444.html)
# Repository: https://github.com/pimpithecat/bench-id
#
# Description:
# Server benchmark script focused on Indonesia & Asia networks.
# Displays System Info, Disk I/O, and multi-node Ookla Speedtest results.
#

VERSION="v2026.12"
SPEEDTEST_VER="1.2.0"

# Default options
RUN_IO=1
RUN_SPEED=1
FAST_MODE=0
USE_COLOR=1
WORK_DIR=""
IO_FILE=""

# Disable color automatically when stdout is not a terminal
[ ! -t 1 ] && USE_COLOR=0

# ---------- COLOR ----------
_color() {
    local code="$1"
    shift
    if [ "$USE_COLOR" -eq 1 ]; then
        printf '\033[%sm%s\033[0m' "$code" "$*"
    else
        printf '%s' "$*"
    fi
}

_red()    { _color "0;31" "$*"; }
_green()  { _color "0;32" "$*"; }
_yellow() { _color "0;33" "$*"; }
_blue()   { _color "0;36" "$*"; }
_bold()   { _color "1" "$*"; }

# ---------- CLEANUP ----------
cleanup() {
    [ -n "$IO_FILE" ] && [ -e "$IO_FILE" ] && rm -f "$IO_FILE"
    [ -n "$WORK_DIR" ] && [ -d "$WORK_DIR" ] && rm -rf "$WORK_DIR"
}

_exit() {
    echo
    _red "Script terminated. Cleaning up..."
    echo
    cleanup
    exit 1
}

trap cleanup EXIT
trap _exit INT QUIT TERM

# ---------- HELPERS ----------
_exists() { command -v "$1" >/dev/null 2>&1; }

_fetch_stdout() {
    local url="$1"
    local timeout="${2:-6}"
    if _exists curl; then
        curl -fsSL --max-time "$timeout" "$url" 2>/dev/null
    elif _exists wget; then
        wget -qO- --timeout="$timeout" "$url" 2>/dev/null
    else
        return 1
    fi
}

_fetch_file() {
    local url="$1"
    local dest="$2"
    if _exists curl; then
        curl -fsSL --max-time 60 -o "$dest" "$url" 2>/dev/null
    elif _exists wget; then
        wget -qO "$dest" --timeout=60 "$url" 2>/dev/null
    else
        return 1
    fi
}

next() {
    printf '%.0s-' {1..72}
    echo
}

usage() {
    cat <<EOF
Bench Indo Edition ($VERSION)
Usage: $0 [options]

Options:
  --no-io       Skip Disk I/O benchmark
  --no-speed    Skip Network Speedtest benchmark
  --fast        Faster run (1 Disk I/O pass, fewer speedtest retries)
  --no-color    Disable ANSI color output
  -v, --version Show version information
  -h, --help    Show this help message
EOF
}

parse_args() {
    while [ $# -gt 0 ]; do
        case "$1" in
            --no-io)    RUN_IO=0 ;;
            --no-speed) RUN_SPEED=0 ;;
            --fast)     FAST_MODE=1 ;;
            --no-color) USE_COLOR=0 ;;
            -v|--version)
                echo "Bench Indo Edition $VERSION"
                exit 0
                ;;
            -h|--help)
                usage
                exit 0
                ;;
            *)
                _red "Unknown option: $1"
                echo
                usage
                exit 1
                ;;
        esac
        shift
    done
}

# ---------- SYSTEM INFO ----------
get_system_info() {
    cname="N/A"
    cores="N/A"
    freq=""
    ccache="N/A"

    if [ -r /proc/cpuinfo ]; then
        cname=$(awk -F: '/^model name/{sub(/^[ \t]+/,"",$2); print $2; exit}' /proc/cpuinfo)
        cores=$(grep -c '^processor' /proc/cpuinfo 2>/dev/null || true)
        freq=$(awk -F: '/^cpu MHz/{sub(/^[ \t]+/,"",$2); printf "%.1f", $2; exit}' /proc/cpuinfo)
        ccache=$(awk -F: '/^cache size/{sub(/^[ \t]+/,"",$2); print $2; exit}' /proc/cpuinfo)
    fi

    if { [ -z "$cname" ] || [ "$cname" = "N/A" ]; } && _exists lscpu; then
        cname=$(LANG=C lscpu 2>/dev/null | awk -F: '/^Model name:/{sub(/^[ \t]+/,"",$2); print $2; exit}')
    fi
    [ -z "$cname" ] && cname="N/A"
    [ -z "$cores" ] || [ "$cores" = "0" ] && cores=$(nproc 2>/dev/null || echo "N/A")
    [ -z "$ccache" ] && ccache="N/A"

    aes=""
    virtflags=""
    if [ -r /proc/cpuinfo ]; then
        cpu_flags=$(grep -m1 -E '^(flags|Features)[[:space:]]*:' /proc/cpuinfo || true)
        echo "$cpu_flags" | grep -qwE 'aes' && aes="yes"
        echo "$cpu_flags" | grep -qwE 'vmx|svm' && virtflags="yes"
    fi

    if _exists free; then
        read -r ram usedram < <(LANG=C free -m | awk '/^Mem:/{print $2, $3}')
        read -r swap usedswap < <(LANG=C free -m | awk '/^Swap:/{print $2, $3}')
    fi
    ram="${ram:-0}"; usedram="${usedram:-0}"
    swap="${swap:-0}"; usedswap="${usedswap:-0}"

    if [ -r /proc/uptime ]; then
        uptime_str=$(awk '{d=int($1/86400); h=int(($1%86400)/3600); m=int(($1%3600)/60); printf "%d days, %d hrs, %d min", d, h, m}' /proc/uptime)
    else
        uptime_str="N/A"
    fi

    if [ -r /proc/loadavg ]; then
        loadavg=$(awk '{print $1", "$2", "$3}' /proc/loadavg)
    else
        loadavg="N/A"
    fi

    if [ -r /etc/os-release ]; then
        os=$(awk -F= '/^PRETTY_NAME=/{gsub(/"/,"",$2); print $2; exit}' /etc/os-release)
    elif [ -r /etc/issue ]; then
        os=$(head -n1 /etc/issue | sed 's/\\[a-z]//g; s/^[ \t]*//; s/[ \t]*$//')
    else
        os="Unknown"
    fi
    [ -z "$os" ] && os="Unknown"

    arch=$(uname -m)
    kern=$(uname -r)

    if _exists systemd-detect-virt; then
        virt=$(systemd-detect-virt 2>/dev/null || true)
        [ -z "$virt" ] && virt="none"
    else
        virt="Unknown"
    fi

    tcp_cc="N/A"
    if [ -r /proc/sys/net/ipv4/tcp_congestion_control ]; then
        tcp_cc=$(cat /proc/sys/net/ipv4/tcp_congestion_control 2>/dev/null || echo "N/A")
    fi

    read -r disk_total disk_used disk_avail < <(LANG=C df -h / | awk 'NR==2{print $2, $3, $4}')
    disk_total="${disk_total:-N/A}"; disk_used="${disk_used:-N/A}"; disk_avail="${disk_avail:-N/A}"

    # Best-effort ISP / Location lookup (does not print raw IP)
    net_org=""
    net_loc=""
    ip_json=$(_fetch_stdout "https://ipinfo.io/json" 5 || true)
    if [ -n "$ip_json" ]; then
        net_org=$(echo "$ip_json" | awk -F'"' '/"org":/{print $4; exit}')
        net_city=$(echo "$ip_json" | awk -F'"' '/"city":/{print $4; exit}')
        net_region=$(echo "$ip_json" | awk -F'"' '/"region":/{print $4; exit}')
        net_country=$(echo "$ip_json" | awk -F'"' '/"country":/{print $4; exit}')
        if [ -n "$net_city" ] || [ -n "$net_country" ]; then
            net_loc="${net_city:+$net_city, }${net_region:+$net_region, }${net_country}"
            net_loc="${net_loc%, }"
        fi
    fi
}

print_system_info() {
    local core_display="$cores"
    [ -n "$freq" ] && core_display="$cores @ ${freq} MHz"

    echo " CPU Model          : $(_blue "$cname")"
    echo " CPU Cores          : $(_blue "$core_display")"
    echo " CPU Cache          : $(_blue "$ccache")"
    if [ -n "$aes" ]; then
        echo " AES-NI             : $(_green "Enabled")"
    else
        echo " AES-NI             : $(_red "Disabled")"
    fi
    if [ -n "$virtflags" ]; then
        echo " VM-x/AMD-V         : $(_green "Enabled")"
    else
        echo " VM-x/AMD-V         : $(_red "Disabled")"
    fi
    echo " Total Disk         : $(_yellow "$disk_total") $(_blue "($disk_used Used, $disk_avail Free)")"
    echo " Total RAM          : $(_yellow "${ram} MB") $(_blue "(${usedram} MB Used)")"
    echo " Total Swap         : $(_yellow "${swap} MB") $(_blue "(${usedswap} MB Used)")"
    echo " System Uptime      : $(_blue "$uptime_str")"
    echo " Load Average       : $(_blue "$loadavg")"
    echo " OS                 : $(_blue "$os")"
    echo " Arch               : $(_blue "$arch")"
    echo " Kernel             : $(_blue "$kern")"
    echo " Virtualization     : $(_blue "$virt")"
    echo " TCP Congestion     : $(_blue "$tcp_cc")"
    [ -n "$net_org" ] && echo " ISP / Org          : $(_blue "$net_org")"
    [ -n "$net_loc" ] && echo " Location           : $(_blue "$net_loc")"
}

# ---------- DISK I/O ----------
io_test() {
    local count="$1"
    local out
    # Write to current directory (not /tmp) to avoid measuring tmpfs/RAM disk
    IO_FILE="./benchtest_$$"
    out=$(LANG=C dd if=/dev/zero of="$IO_FILE" bs=512k count="$count" conv=fdatasync 2>&1 || true)
    rm -f "$IO_FILE"
    IO_FILE=""
    echo "$out" | awk -F',' '{io=$NF} END{gsub(/^[ \t]+|[ \t]+$/,"",io); print io}'
}

io_to_mbs() {
    awk -v s="$1" '
        BEGIN {
            if (match(s, /^([0-9]+(\.[0-9]+)?)[[:space:]]*([A-Za-z]+\/s)$/, m)) {
                val = m[1] + 0
                unit = m[3]
                if (unit == "TB/s")      print val * 1024 * 1024
                else if (unit == "GB/s") print val * 1024
                else if (unit == "MB/s") print val
                else if (unit == "kB/s" || unit == "KB/s") print val / 1024
                else if (unit == "B/s")  print val / (1024 * 1024)
                else print 0
            } else {
                # Fallback for awk without 3-arg match (mawk/busybox)
                n = split(s, t, " ")
                if (n >= 2) {
                    val = t[1] + 0
                    unit = t[2]
                    if (unit == "TB/s")      print val * 1024 * 1024
                    else if (unit == "GB/s") print val * 1024
                    else if (unit == "MB/s") print val
                    else if (unit == "kB/s" || unit == "KB/s") print val / 1024
                    else if (unit == "B/s")  print val / (1024 * 1024)
                    else print 0
                } else {
                    print 0
                }
            }
        }
    '
}

print_io() {
    echo " $(_green "Disk I/O Benchmark")"
    local free_kb count runs
    free_kb=$(LANG=C df -Pk . | awk 'NR==2{print $4}')
    free_kb="${free_kb:-0}"

    if [ "$free_kb" -lt 655360 ]; then
        _yellow " Skipping Disk I/O: insufficient free disk space (< 640 MB) in current directory."
        echo
        return
    fi

    if [ "$FAST_MODE" -eq 1 ]; then
        count=512   # 256 MB
        runs=1
    elif [ "$free_kb" -lt 2097152 ]; then
        count=1024  # 512 MB
        runs=3
    else
        count=2048  # 1024 MB
        runs=3
    fi

    local i speed mbs sum=0 valid=0
    local labels=("1st" "2nd" "3rd")
    for ((i = 1; i <= runs; i++)); do
        speed=$(io_test "$count")
        if [ -n "$speed" ]; then
            echo " I/O Speed (${labels[i-1]} run) : $(_yellow "$speed")"
            mbs=$(io_to_mbs "$speed")
            sum=$(awk -v a="$sum" -v b="$mbs" 'BEGIN{printf "%.4f", a + b}')
            valid=$((valid + 1))
        else
            echo " I/O Speed (${labels[i-1]} run) : $(_red "Failed")"
        fi
    done

    if [ "$valid" -gt 0 ]; then
        local avg
        avg=$(awk -v s="$sum" -v n="$valid" 'BEGIN{printf "%.1f MB/s", s / n}')
        echo " I/O Average         : $(_green "$avg")"
    fi
}

# ---------- SPEEDTEST ----------
install_speedtest() {
    if [ -x "$WORK_DIR/speedtest-cli/speedtest" ]; then
        return 0
    fi

    local arch sys url tarball
    arch=$(uname -m)
    case "$arch" in
        x86_64)       sys="x86_64" ;;
        i386|i686)    sys="i386" ;;
        aarch64)      sys="aarch64" ;;
        armv7l|armv7) sys="armhf" ;;
        armv6l)       sys="armel" ;;
        *)
            _red "Unsupported architecture for Ookla Speedtest CLI: $arch"
            echo
            return 1
            ;;
    esac

    url="https://install.speedtest.net/app/cli/ookla-speedtest-${SPEEDTEST_VER}-linux-${sys}.tgz"
    tarball="$WORK_DIR/speedtest.tgz"
    mkdir -p "$WORK_DIR/speedtest-cli"

    echo " Downloading Ookla Speedtest CLI (${SPEEDTEST_VER}, ${sys})..."
    if ! _fetch_file "$url" "$tarball"; then
        _red "Failed to download Ookla Speedtest CLI."
        echo
        return 1
    fi

    if ! tar zxf "$tarball" -C "$WORK_DIR/speedtest-cli" 2>/dev/null; then
        _red "Failed to extract Ookla Speedtest CLI archive."
        echo
        return 1
    fi
    chmod +x "$WORK_DIR/speedtest-cli/speedtest"
    rm -f "$tarball"
}

speed_test() {
    local id="$1"
    local node="$2"
    local retries=2
    [ "$FAST_MODE" -eq 1 ] && retries=1

    local bin="$WORK_DIR/speedtest-cli/speedtest"
    local log="$WORK_DIR/speedtest-cli/result.csv"
    local args=(--accept-license --accept-gdpr --format=csv --progress=no)
    [ -n "$id" ] && args+=(--server-id="$id")

    local success=0
    local attempt
    for ((attempt = 1; attempt <= retries; attempt++)); do
        if "$bin" "${args[@]}" > "$log" 2>/dev/null && [ -s "$log" ]; then
            success=1
            break
        fi
        [ "$attempt" -lt "$retries" ] && sleep 2
    done

    local up="Failed" dl="Failed" lat="-" loss="-"
    if [ "$success" -eq 1 ]; then
        # CSV format:
        # "server name","server id","idle latency","idle jitter","packet loss","download","upload",...
        # download/upload are in bytes per second
        local parsed
        parsed=$(awk -F'","' '
            NR==1 {
                gsub(/^"/, "", $1); gsub(/"$/, "", $NF)
                lat_val = $3 + 0
                loss_val = $5
                dl_bps = $6 + 0
                up_bps = $7 + 0
                dl_mbps = (dl_bps * 8) / 1000000
                up_mbps = (up_bps * 8) / 1000000
                loss_fmt = (loss_val == "" || loss_val == "N/A") ? "-" : sprintf("%.1f%%", loss_val + 0)
                printf "%.2f Mbps|%.2f Mbps|%.2f ms|%s", up_mbps, dl_mbps, lat_val, loss_fmt
            }
        ' "$log")
        if [ -n "$parsed" ]; then
            IFS='|' read -r up dl lat loss <<< "$parsed"
        fi
    fi

    printf " %-18s %-14s %-14s %-12s %-10s\n" "$node" "$up" "$dl" "$lat" "$loss"
}

run_speedtest() {
    echo " $(_green "Network Speed Test (Indonesia & Asia Focus)")"
    if ! install_speedtest; then
        _yellow " Skipping Speedtest due to installation error."
        echo
        return
    fi

    printf " %-18s %-14s %-14s %-12s %-10s\n" "Node" "Upload" "Download" "Latency" "Loss"
    next
    speed_test ""      "Auto (Nearest)"
    speed_test "64184" "Jakarta"
    speed_test "18201" "Jakarta 2"
    speed_test "4302"  "Surabaya"
    speed_test "40895" "Medan"
    speed_test "72796" "Makassar"
    speed_test "13623" "Singapore"
    speed_test "21569" "Tokyo"
}

# ---------- OUTPUT ----------
print_intro() {
    [ -t 1 ] && clear
    echo "────────────────────────────────────────────────────────────────────────"
    echo " $(_bold "Bench Indo Edition ($VERSION)")"
    echo " Created by pimpiTheCat  |  https://github.com/pimpithecat/bench-id"
    echo "────────────────────────────────────────────────────────────────────────"
}

print_end() {
    local elapsed="$1"
    echo "────────────────────────────────────────────────────────────────────────"
    echo " Finished on : $(date '+%Y-%m-%d %H:%M:%S %Z')"
    echo " Duration    : ${elapsed} sec"
    echo "────────────────────────────────────────────────────────────────────────"
}

# ---------- MAIN ----------
main() {
    parse_args "$@"

    if ! _exists curl && ! _exists wget; then
        _red "Error: either 'curl' or 'wget' is required."
        echo
        exit 1
    fi

    WORK_DIR=$(mktemp -d "${TMPDIR:-/tmp}/bench-indo.XXXXXX")

    local start end
    start=$(date +%s)

    print_intro
    get_system_info
    print_system_info
    next

    if [ "$RUN_IO" -eq 1 ]; then
        print_io
        next
    fi

    if [ "$RUN_SPEED" -eq 1 ]; then
        run_speedtest
    fi

    end=$(date +%s)
    print_end "$((end - start))"
    echo
}

main "$@"
