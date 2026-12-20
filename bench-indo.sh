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
SHARE_URL="${BENCH_SHARE_URL:-https://bench.pimpi.casa/api/reports}"
RUN_IO=1
RUN_SPEED=1
RUN_OOKLA=0
RUN_SHARE=0
SAVE_FILE=""
FAST_MODE=0
USE_COLOR=1
WORK_DIR=""
IO_FILE=""

# Captured report arrays for --share JSON payload
IO_RUNS=()
IO_AVG=""
IO_4K_READ=""
IO_4K_WRITE=""
IO_4K_NOTE=""
LAT_RECORDS=()
SPEED_RECORDS=()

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
    printf '%.0s-' {1..76}
    echo
}

usage() {
    cat <<EOF
Bench Indo Edition ($VERSION)
Usage: $0 [options]

Options:
  --ookla       Also run multi-node Indonesia & Asia Ookla Speedtest
  --share       Upload report to web viewer (bench.pimpi.casa) and print link
  --save [file] Save clean report output to a local file
  --no-io       Skip Disk I/O benchmark
  --no-speed    Skip Network Speedtest benchmark
  --fast        Faster run (1 Disk I/O pass, smaller Cloudflare payload)
  --no-color    Disable ANSI color output
  -v, --version Show version information
  -h, --help    Show this help message
EOF
}

parse_args() {
    while [ $# -gt 0 ]; do
        case "$1" in
            --ookla)    RUN_OOKLA=1 ;;
            --share)    RUN_SHARE=1 ;;
            --save)
                if [ -n "${2:-}" ] && [ "${2:0:1}" != "-" ]; then
                    SAVE_FILE="$2"
                    shift
                else
                    SAVE_FILE="bench-report-$(date '+%Y%m%d-%H%M%S').txt"
                fi
                ;;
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
        read -r ram usedram availram < <(LANG=C free -m | awk '/^Mem:/{print $2, $3, ($7 != "" ? $7 : $4)}')
        read -r swap usedswap < <(LANG=C free -m | awk '/^Swap:/{print $2, $3}')
    fi
    ram="${ram:-0}"; usedram="${usedram:-0}"; availram="${availram:-0}"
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
    disk_inodes=$(LANG=C df -Pi / | awk 'NR==2{print $5}')
    if [ -z "$disk_inodes" ] || [ "$disk_inodes" = "-" ]; then
        disk_inodes=""
    fi

    # Detect root disk type (NVMe / SSD / HDD / Virtual)
    disk_type=""
    if _exists lsblk; then
        local root_src tran rota
        if _exists findmnt; then
            root_src=$(findmnt -no SOURCE / 2>/dev/null | head -n1 | sed 's/\[.*\]//' || true)
        else
            root_src=$(LANG=C df / | awk 'NR==2{print $1}')
        fi
        # Walk up LVM/LUKS/partition stack to the underlying disk device
        read -r rota tran < <(lsblk -s -no TYPE,ROTA,TRAN "$root_src" 2>/dev/null | awk '$1=="disk"{print $2, $3; exit}' || true)
        if [ "${tran:-}" = "nvme" ]; then
            disk_type="NVMe"
        elif [ "$virt" != "none" ] && [ "$virt" != "Unknown" ] && { [ "${rota:-}" = "1" ] || [ -z "${tran:-}" ] || [ "${tran:-}" = "virtio" ]; }; then
            disk_type="Virtual"
        elif [ "${rota:-}" = "0" ]; then
            disk_type="SSD"
        elif [ "${rota:-}" = "1" ]; then
            disk_type="HDD"
        fi
    fi

    # NTP / Time sync status
    ntp_status="Unknown"
    if _exists timedatectl; then
        local ntp_val
        ntp_val=$(timedatectl show -p NTPSynchronized --value 2>/dev/null || true)
        if [ "$ntp_val" = "yes" ]; then
            ntp_status="Synchronized"
        elif [ "$ntp_val" = "no" ]; then
            ntp_status="Not synced"
        else
            if timedatectl status 2>/dev/null | grep -qi "synchronized:[[:space:]]*yes"; then
                ntp_status="Synchronized"
            elif timedatectl status 2>/dev/null | grep -qi "synchronized:[[:space:]]*no"; then
                ntp_status="Not synced"
            fi
        fi
    elif _exists chronyc; then
        if chronyc tracking 2>/dev/null | grep -qi "Leap status.*Normal"; then
            ntp_status="Synchronized"
        fi
    fi

    # IPv4 / IPv6 connectivity status
    ipv4_status="Offline"
    ipv6_status="Offline"
    if _exists curl; then
        curl -4fsS --max-time 3 -o /dev/null "https://1.1.1.1/cdn-cgi/trace" 2>/dev/null && ipv4_status="Online"
        curl -6fsS --max-time 3 -o /dev/null "https://[2606:4700:4700::1111]/cdn-cgi/trace" 2>/dev/null && ipv6_status="Online"
    elif _exists ping; then
        ping -4 -c 1 -W 2 1.1.1.1 >/dev/null 2>&1 && ipv4_status="Online"
        ping -6 -c 1 -W 2 2606:4700:4700::1111 >/dev/null 2>&1 && ipv6_status="Online"
    fi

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

_fmt_mb() {
    awk -v m="$1" 'BEGIN {
        if (m + 0 >= 1024) printf "%.1f GB", m / 1024
        else printf "%d MB", m + 0
    }'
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
    local disk_extra="$disk_used Used, $disk_avail Free"
    [ -n "$disk_inodes" ] && disk_extra="$disk_extra, $disk_inodes Inodes"
    [ -n "$disk_type" ] && disk_extra="$disk_extra, $disk_type"
    echo " Total Disk         : $(_yellow "$disk_total") $(_blue "($disk_extra)")"
    local ram_t ram_u ram_a swap_t swap_u
    ram_t=$(_fmt_mb "$ram")
    ram_u=$(_fmt_mb "$usedram")
    ram_a=$(_fmt_mb "$availram")
    swap_t=$(_fmt_mb "$swap")
    swap_u=$(_fmt_mb "$usedswap")
    echo " Total RAM          : $(_yellow "$ram_t") $(_blue "($ram_u Used, $ram_a Avail)")"
    echo " Total Swap         : $(_yellow "$swap_t") $(_blue "($swap_u Used)")"
    echo " System Uptime      : $(_blue "$uptime_str")"
    echo " Load Average       : $(_blue "$loadavg")"
    echo " OS                 : $(_blue "$os")"
    echo " Arch               : $(_blue "$arch")"
    echo " Kernel             : $(_blue "$kern")"
    echo " Virtualization     : $(_blue "$virt")"
    echo " TCP Congestion     : $(_blue "$tcp_cc")"
    if [ "$ntp_status" = "Synchronized" ]; then
        echo " NTP Sync           : $(_green "$ntp_status")"
    elif [ "$ntp_status" = "Not synced" ]; then
        echo " NTP Sync           : $(_red "$ntp_status")"
    else
        echo " NTP Sync           : $(_yellow "$ntp_status")"
    fi
    local ip4_disp ip6_disp
    [ "$ipv4_status" = "Online" ] && ip4_disp=$(_green "Online") || ip4_disp=$(_red "Offline")
    [ "$ipv6_status" = "Online" ] && ip6_disp=$(_green "Online") || ip6_disp=$(_red "Offline")
    echo " IPv4 / IPv6        : ${ip4_disp} / ${ip6_disp}"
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
            IO_RUNS+=("$speed")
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
        IO_AVG="$avg"
        echo " I/O Average         : $(_green "$avg")"
    fi

    # Random 4K IOPS benchmark (optional, requires fio)
    if _exists fio; then
        local fio_runtime=5
        [ "$FAST_MODE" -eq 1 ] && fio_runtime=3
        local fio_file="./benchfio_$$"
        IO_FILE="$fio_file"
        local fio_out
        fio_out=$(fio --name=rand4k --filename="$fio_file" --size=64M --bs=4k \
            --rw=randrw --rwmixread=70 --ioengine=psync --direct=1 \
            --time_based --runtime="$fio_runtime" --group_reporting \
            --output-format=terse 2>/dev/null || true)
        rm -f "$fio_file"
        IO_FILE=""
        if [ -n "$fio_out" ]; then
            local r_bw r_iops w_bw w_iops
            IFS=';' read -r _ _ _ _ _ _ r_bw r_iops _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ w_bw w_iops _ <<< "$fio_out"
            if [ -n "${r_iops:-}" ] && [ -n "${w_iops:-}" ]; then
                local r_mbs w_mbs
                r_mbs=$(awk -v k="${r_bw:-0}" 'BEGIN{printf "%.1f MB/s", k/1024}')
                w_mbs=$(awk -v k="${w_bw:-0}" 'BEGIN{printf "%.1f MB/s", k/1024}')
                IO_4K_READ="${r_mbs} (${r_iops} IOPS)"
                IO_4K_WRITE="${w_mbs} (${w_iops} IOPS)"
                echo " 4K Rand Read (70%)  : $(_yellow "$r_mbs") $(_blue "($r_iops IOPS)")"
                echo " 4K Rand Write (30%) : $(_yellow "$w_mbs") $(_blue "($w_iops IOPS)")"
            fi
        fi
    else
        IO_4K_NOTE="Skipped (install 'fio' to enable)"
        echo " 4K Random IOPS      : $(_blue "Skipped (install 'fio' to enable)")"
    fi
}

# ---------- REGIONAL LATENCY ----------
tcp_rtt() {
    local url="$1"
    local samples=()
    local i dns conn ms
    for i in 1 2 3; do
        if _exists curl; then
            read -r dns conn < <(curl -sS -o /dev/null --max-time 4 -w '%{time_namelookup} %{time_connect}' "$url" 2>/dev/null || echo "")
            if [ -n "$conn" ]; then
                ms=$(awk -v d="${dns:-0}" -v c="$conn" 'BEGIN { r = (c - d) * 1000; if (r > 0) printf "%.2f", r }')
                [ -n "$ms" ] && samples+=("$ms")
            fi
        fi
    done

    if [ "${#samples[@]}" -eq 0 ]; then
        echo "Timeout"
        return
    fi

    printf '%s\n' "${samples[@]}" | sort -n | awk '
        { a[NR] = $1 }
        END {
            if (NR == 0) print "Timeout"
            else if (NR % 2 == 1) printf "%.2f ms", a[(NR+1)/2]
            else printf "%.2f ms", (a[NR/2] + a[NR/2+1]) / 2
        }
    '
}

run_latency_matrix() {
    echo " $(_green "Regional Latency (TCP RTT, No Rate Limit)")"
    if ! _exists curl; then
        _yellow " Skipping Regional Latency: 'curl' not installed."
        echo
        return
    fi
    printf " %-30s %-14s\n" "Endpoint" "Latency"
    next

    local targets=(
        "Cloudflare DNS (Anycast)|https://1.1.1.1"
        "Google DNS (Anycast)|https://8.8.8.8"
        "AWS Jakarta (ap-southeast-3)|https://dynamodb.ap-southeast-3.amazonaws.com"
        "AWS Singapore (ap-southeast-1)|https://dynamodb.ap-southeast-1.amazonaws.com"
        "AWS Hong Kong (ap-east-1)|https://dynamodb.ap-east-1.amazonaws.com"
        "AWS Tokyo (ap-northeast-1)|https://dynamodb.ap-northeast-1.amazonaws.com"
    )
    local entry name url rtt
    for entry in "${targets[@]}"; do
        name="${entry%%|*}"
        url="${entry#*|}"
        rtt=$(tcp_rtt "$url")
        LAT_RECORDS+=("${name}|${rtt}")
        printf " %-30s %-14s\n" "$name" "$rtt"
    done
}

# ---------- SPEEDTEST (CLOUDFLARE PRIMARY + OPTIONAL OOKLA) ----------
bytes_per_sec_to_mbps() {
    awk -v bps="$1" 'BEGIN { printf "%.2f Mbps", (bps * 8) / 1000000 }'
}

cf_latency() {
    local samples=()
    local i dns conn ms
    for i in 1 2 3; do
        if _exists curl; then
            read -r dns conn < <(curl -sS -o /dev/null --max-time 5 -w '%{time_namelookup} %{time_connect}' \
                "https://speed.cloudflare.com/__down?bytes=0" 2>/dev/null || echo "")
            if [ -n "$conn" ]; then
                # TCP handshake RTT (excludes DNS lookup and TLS/Worker overhead)
                ms=$(awk -v d="${dns:-0}" -v c="$conn" 'BEGIN { r = (c - d) * 1000; if (r > 0) printf "%.2f", r }')
                [ -n "$ms" ] && samples+=("$ms")
            fi
        fi
    done

    if [ "${#samples[@]}" -eq 0 ]; then
        echo "-"
        return
    fi

    printf '%s\n' "${samples[@]}" | sort -n | awk '
        { a[NR] = $1 }
        END {
            if (NR == 0) print "-"
            else if (NR % 2 == 1) printf "%.2f ms", a[(NR+1)/2]
            else printf "%.2f ms", (a[NR/2] + a[NR/2+1]) / 2
        }
    '
}

run_cloudflare_speedtest() {
    local dl_bytes=50000000   # 50 MB
    local up_bytes=25000000   # 25 MB
    if [ "$FAST_MODE" -eq 1 ]; then
        dl_bytes=25000000     # 25 MB
        up_bytes=10000000     # 10 MB
    fi

    local colo=""
    local trace
    trace=$(_fetch_stdout "https://speed.cloudflare.com/cdn-cgi/trace" 5 || true)
    if [ -n "$trace" ]; then
        colo=$(echo "$trace" | awk -F= '/^colo=/{print $2; exit}')
    fi
    local label="Cloudflare"
    [ -n "$colo" ] && label="Cloudflare ($colo)"

    local lat dl="Failed" up="Failed"
    lat=$(cf_latency)

    if _exists curl; then
        local dl_bps up_bps
        dl_bps=$(curl -sS -o /dev/null --max-time 45 -w '%{speed_download}' \
            "https://speed.cloudflare.com/__down?bytes=${dl_bytes}" 2>/dev/null || echo "0")
        if awk -v v="$dl_bps" 'BEGIN { exit !(v+0 > 0) }'; then
            dl=$(bytes_per_sec_to_mbps "$dl_bps")
        fi

        local up_file="$WORK_DIR/cf_upload.bin"
        if dd if=/dev/zero of="$up_file" bs=1M count="$((up_bytes / 1000000))" >/dev/null 2>&1; then
            up_bps=$(curl -sS -o /dev/null --max-time 45 -X POST \
                -H "Content-Type: application/octet-stream" \
                --data-binary "@${up_file}" \
                -w '%{speed_upload}' \
                "https://speed.cloudflare.com/__up" 2>/dev/null || echo "0")
            rm -f "$up_file"
            if awk -v v="$up_bps" 'BEGIN { exit !(v+0 > 0) }'; then
                up=$(bytes_per_sec_to_mbps "$up_bps")
            fi
        fi
    else
        # wget fallback (download only)
        local t0 t1 elapsed bps
        t0=$(date +%s%N 2>/dev/null || date +%s)
        if wget -qO /dev/null --timeout=45 "https://speed.cloudflare.com/__down?bytes=${dl_bytes}" 2>/dev/null; then
            t1=$(date +%s%N 2>/dev/null || date +%s)
            bps=$(awk -v a="$t0" -v b="$t1" -v sz="$dl_bytes" '
                BEGIN {
                    if (length(a) > 10) dt = (b - a) / 1000000000
                    else dt = b - a
                    if (dt > 0) printf "%.2f", sz / dt
                    else print 0
                }
            ')
            if awk -v v="$bps" 'BEGIN { exit !(v+0 > 0) }'; then
                dl=$(bytes_per_sec_to_mbps "$bps")
            fi
        fi
        up="N/A (wget)"
    fi

    SPEED_RECORDS+=("${label}|${up}|${dl}|${lat}|-")
    printf " %-22s %-14s %-14s %-12s %-10s\n" "$label" "$up" "$dl" "$lat" "-"
}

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

OOKLA_RATE_LIMITED=0

# Try primary ID, then optional fallback IDs.
# Stops immediately if Ookla returns rate-limit (rc=173 / "Limit reached").
speed_test_ookla() {
    local label="$1"
    shift
    local ids=("$@")

    local bin="$WORK_DIR/speedtest-cli/speedtest"
    local log="$WORK_DIR/speedtest-cli/result.csv"
    local up="Unavailable" dl="Unavailable" lat="-" loss="-"
    local display_name="$label"

    local id rc
    for id in "${ids[@]}"; do
        local args=(--accept-license --accept-gdpr --format=csv --progress=no)
        [ -n "$id" ] && args+=(--server-id="$id")

        "$bin" "${args[@]}" > "$log" 2>&1
        rc=$?

        if [ "$rc" -eq 0 ] && [ -s "$log" ]; then
            local parsed
            parsed=$(awk -F'","' '
                NR==1 {
                    gsub(/^"/, "", $1); gsub(/"$/, "", $NF)
                    sname = $1
                    lat_val = $3 + 0
                    loss_val = $5
                    dl_bps = $6 + 0
                    up_bps = $7 + 0
                    dl_mbps = (dl_bps * 8) / 1000000
                    up_mbps = (up_bps * 8) / 1000000
                    loss_fmt = (loss_val == "" || loss_val == "N/A") ? "-" : sprintf("%.1f%%", loss_val + 0)
                    printf "%s|%.2f Mbps|%.2f Mbps|%.2f ms|%s", sname, up_mbps, dl_mbps, lat_val, loss_fmt
                }
            ' "$log")
            if [ -n "$parsed" ]; then
                IFS='|' read -r real_name up dl lat loss <<< "$parsed"
                # Show real ISP/city if it matches a concise width
                if [ -n "$real_name" ]; then
                    display_name=$(printf "%.22s" "$real_name")
                fi
                break
            fi
        fi

        if [ "$rc" -eq 173 ] || grep -qi "Limit reached" "$log" 2>/dev/null; then
            OOKLA_RATE_LIMITED=1
            SPEED_RECORDS+=("${label}|Rate limited|-|-|-")
            printf " %-22s %-14s %-14s %-12s %-10s\n" "$label" "Rate limited" "-" "-" "-"
            return
        fi

        # Dead/missing server ID -> immediately try next backup ID
        if grep -qi "NoServersException" "$log" 2>/dev/null; then
            continue
        fi
    done

    SPEED_RECORDS+=("${display_name}|${up}|${dl}|${lat}|${loss}")
    printf " %-22s %-14s %-14s %-12s %-10s\n" "$display_name" "$up" "$dl" "$lat" "$loss"
}

run_speedtest() {
    echo " $(_green "Network Speed Test (Cloudflare Anycast)")"
    printf " %-22s %-14s %-14s %-12s %-10s\n" "Node" "Upload" "Download" "Latency" "Loss"
    next
    run_cloudflare_speedtest

    if [ "$RUN_OOKLA" -eq 1 ]; then
        echo
        echo " $(_green "Multi-Node Speed Test (Ookla - Indonesia & Asia)")"
        if ! install_speedtest; then
            _yellow " Skipping Ookla multi-node test due to installation error."
            echo
            return
        fi
        printf " %-22s %-14s %-14s %-12s %-10s\n" "Server" "Upload" "Download" "Latency" "Loss"
        next

        OOKLA_RATE_LIMITED=0
        local nodes=(
            "Jakarta:77276:12807:21643"
            "Surabaya:788:61853"
            "Makassar:72796:10730"
            "Medan:76708:76506"
            "Singapore:13623"
            "Tokyo:48463"
            "Hong Kong:32155"
        )
        local entry label id_list
        for entry in "${nodes[@]}"; do
            if [ "$OOKLA_RATE_LIMITED" -eq 1 ]; then
                _yellow " Stopping remaining Ookla nodes: IP rate limit reached."
                echo
                break
            fi
            label="${entry%%:*}"
            id_list="${entry#*:}"
            IFS=':' read -r -a ids <<< "$id_list"
            speed_test_ookla "$label" "${ids[@]}"
        done
    else
        echo
        echo " $(_blue "Tip: run with --ookla to also test Indonesia & Asia nodes via Ookla CLI.")"
    fi
}

# ---------- OUTPUT ----------
print_intro() {
    [ -t 1 ] && clear
    echo "────────────────────────────────────────────────────────────────────────────"
    echo " $(_bold "Bench Indo Edition ($VERSION)")"
    echo " Created by pimpiTheCat  |  https://github.com/pimpithecat/bench-id"
    echo "────────────────────────────────────────────────────────────────────────────"
}

print_end() {
    local elapsed="$1"
    echo "────────────────────────────────────────────────────────────────────────────"
    echo " Finished on : $(date '+%Y-%m-%d %H:%M:%S %Z')"
    echo " Duration    : ${elapsed} sec"
    echo "────────────────────────────────────────────────────────────────────────────"
}

# ---------- EXPORT / SHARE ----------
_json_esc() {
    awk -v s="$1" 'BEGIN {
        gsub(/\\/, "\\\\", s)
        gsub(/"/, "\\\"", s)
        gsub(/\r/, "", s)
        gsub(/\t/, "\\t", s)
        printf "%s", s
    }'
}

_strip_ansi() {
    sed -E 's/\x1B\[[0-9;]*[mK]//g'
}

build_report_json() {
    local elapsed="$1"
    local raw_file="$2"
    local aes_val="Disabled" virt_val="Disabled"
    [ -n "$aes" ] && aes_val="Enabled"
    [ -n "$virtflags" ] && virt_val="Enabled"

    local runs_json="" r
    for r in "${IO_RUNS[@]}"; do
        [ -n "$runs_json" ] && runs_json="${runs_json},"
        runs_json="${runs_json}\"$(_json_esc "$r")\""
    done

    local lat_json="" rec ep lv
    for rec in "${LAT_RECORDS[@]}"; do
        ep="${rec%%|*}"
        lv="${rec#*|}"
        [ -n "$lat_json" ] && lat_json="${lat_json},"
        lat_json="${lat_json}{\"endpoint\":\"$(_json_esc "$ep")\",\"latency\":\"$(_json_esc "$lv")\"}"
    done

    local spd_json="" sn su sd sl sloss rest
    for rec in "${SPEED_RECORDS[@]}"; do
        IFS='|' read -r sn su sd sl sloss <<< "$rec"
        [ -n "$spd_json" ] && spd_json="${spd_json},"
        spd_json="${spd_json}{\"node\":\"$(_json_esc "$sn")\",\"upload\":\"$(_json_esc "$su")\",\"download\":\"$(_json_esc "$sd")\",\"latency\":\"$(_json_esc "$sl")\",\"loss\":\"$(_json_esc "$sloss")\"}"
    done

    local raw_json=""
    if [ -r "$raw_file" ]; then
        raw_json=$(_strip_ansi < "$raw_file" | awk '
            {
                gsub(/\\/, "\\\\")
                gsub(/"/, "\\\"")
                gsub(/\r/, "")
                gsub(/\t/, "\\t")
                printf "%s%s", (NR>1 ? "\\n" : ""), $0
            }
        ')
    fi

    cat <<EOF
{
  "meta": {
    "version": "$(_json_esc "$VERSION")",
    "finished_at": "$(_json_esc "$(date -u '+%Y-%m-%dT%H:%M:%SZ')")",
    "duration_sec": ${elapsed}
  },
  "system": {
    "cpu_model": "$(_json_esc "$cname")",
    "cpu_cores": "$(_json_esc "$cores")",
    "cpu_freq": "$(_json_esc "$freq")",
    "cpu_cache": "$(_json_esc "$ccache")",
    "aes_ni": "$(_json_esc "$aes_val")",
    "virt_flags": "$(_json_esc "$virt_val")",
    "disk_total": "$(_json_esc "$disk_total")",
    "disk_used": "$(_json_esc "$disk_used")",
    "disk_avail": "$(_json_esc "$disk_avail")",
    "disk_inodes": "$(_json_esc "$disk_inodes")",
    "disk_type": "$(_json_esc "$disk_type")",
    "ram_total": "${ram} MB",
    "ram_used": "${usedram} MB",
    "ram_avail": "${availram} MB",
    "swap_total": "${swap} MB",
    "swap_used": "${usedswap} MB",
    "uptime": "$(_json_esc "$uptime_str")",
    "loadavg": "$(_json_esc "$loadavg")",
    "os": "$(_json_esc "$os")",
    "arch": "$(_json_esc "$arch")",
    "kernel": "$(_json_esc "$kern")",
    "virtualization": "$(_json_esc "$virt")",
    "tcp_cc": "$(_json_esc "$tcp_cc")",
    "ntp_sync": "$(_json_esc "$ntp_status")",
    "ipv4": "$(_json_esc "$ipv4_status")",
    "ipv6": "$(_json_esc "$ipv6_status")",
    "isp": "$(_json_esc "$net_org")",
    "location": "$(_json_esc "$net_loc")"
  },
  "io": {
    "runs": [${runs_json}],
    "average": "$(_json_esc "$IO_AVG")",
    "rand4k_read": "$(_json_esc "$IO_4K_READ")",
    "rand4k_write": "$(_json_esc "$IO_4K_WRITE")",
    "note": "$(_json_esc "$IO_4K_NOTE")"
  },
  "latency": [${lat_json}],
  "speedtest": [${spd_json}],
  "raw_text": "${raw_json}"
}
EOF
}

upload_report() {
    local json_file="$1"
    if ! _exists curl; then
        _yellow " Share skipped: 'curl' is required to upload reports."
        echo
        return
    fi

    echo " Uploading report to viewer..."
    local resp
    resp=$(curl -fsSL --max-time 15 -X POST \
        -H "Content-Type: application/json" \
        --data-binary "@${json_file}" \
        "$SHARE_URL" 2>/dev/null || true)

    local share_link
    share_link=$(echo "$resp" | awk -F'"' '{for(i=1;i<=NF;i++) if($i=="url"){print $(i+2); exit}}')
    if [ -n "$share_link" ]; then
        echo " Share URL   : $(_green "$share_link")"
    else
        _yellow " Upload failed: could not publish report to ${SHARE_URL}"
        echo
    fi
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
    local raw_log="$WORK_DIR/report.txt"
    local json_file="$WORK_DIR/report.json"

    local start end elapsed
    start=$(date +%s)

    if [ "$RUN_SHARE" -eq 1 ] || [ -n "$SAVE_FILE" ]; then
        exec 3>&1
        exec > >(tee "$raw_log")
    fi

    print_intro
    get_system_info
    print_system_info
    next

    if [ "$RUN_IO" -eq 1 ]; then
        print_io
        next
    fi

    if [ "$RUN_SPEED" -eq 1 ]; then
        run_latency_matrix
        next
        run_speedtest
    fi

    end=$(date +%s)
    elapsed=$((end - start))
    print_end "$elapsed"

    if [ "$RUN_SHARE" -eq 1 ] || [ -n "$SAVE_FILE" ]; then
        exec 1>&3 3>&-
        sleep 0.1
    fi

    if [ -n "$SAVE_FILE" ]; then
        if _strip_ansi < "$raw_log" > "$SAVE_FILE"; then
            echo " Saved report : $(_green "$SAVE_FILE")"
        else
            _yellow " Save failed: could not write to ${SAVE_FILE}"
            echo
        fi
    fi

    if [ "$RUN_SHARE" -eq 1 ]; then
        build_report_json "$elapsed" "$raw_log" > "$json_file"
        upload_report "$json_file"
    fi

    echo
}

main "$@"
