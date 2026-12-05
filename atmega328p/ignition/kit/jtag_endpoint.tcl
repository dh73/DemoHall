# DE10-Nano JTAG endpoint of the Ignition image: the console bridge (virtual
# JTAG 0) and the host link (virtual JTAG 1).
# Runs in quartus_stp on the machine with the board's USB Blaster II and serves
# data-register scans of the bridge to one client on a localhost TCP port
# (quartus_stp holds its console output until exit when stdout is a pipe, so
# the protocol does not use stdio):
#   endpoint -> "READY <hardware> <device> usercode=<hex>" once (the image's
#               JTAG USERCODE: its configuration checksum), then "R <hex>" per scan (the
#               response captured at Capture-DR) or "E <message>" on an error
#   client   -> "S <hex>"  one scan of the <width>-bit request (MSB-first hex)
#               "L <bits> <hex>"  one scan of the native-Linux image's host
#                          link (virtual-JTAG instance 1)
#               "Q"        release the device and exit
#   quartus_stp -t jtag_endpoint.tcl <cable name or glob> <port> <width>
# run.py drives it.
set pattern [lindex $argv 0]
set port [lindex $argv 1]
set width [lindex $argv 2]
set hw ""
# The exact cable name (e.g. "DE-SoC [1-3]", as the Arduino port), else a glob.
foreach h [get_hardware_names] {if {$h eq $pattern} {set hw $h}}
if {$hw eq ""} {foreach h [get_hardware_names] {if {[string match $pattern $h]} {set hw $h}}}
if {$hw eq ""} {puts "E no JTAG hardware matches $pattern"; exit 1}
set dev ""
foreach d [get_device_names -hardware_name $hw] {if {[string match "*5CSE*" $d]} {set dev $d}}
if {$dev eq ""} {puts "E no Cyclone V 5CSE device on $hw"; exit 1}
open_device -hardware_name $hw -device_name $dev
device_lock -timeout 10000
# USERCODE (IR 0x007): Quartus writes the image's checksum there
# (USE_CHECKSUM_AS_USERCODE), so the host knows which image the board runs.
set usercode unknown
if {![catch {device_ir_shift -ir_value 7 -no_captured_ir_value}]} {
  catch {set usercode [device_dr_shift -length 32 -dr_value 00000000 -value_in_hex]}
}
if {[catch {device_virtual_ir_shift -instance_index 0 -ir_value 1 -no_captured_ir_value} msg]} {
  puts "E virtual IR select failed: $msg"
  device_unlock
  close_device
  exit 1
}
# The Ignition image has its host link at
# instance 1; other images have none and "L" scans report an error. A DR scan
# goes to the instance the last virtual-IR shift selected (quartus_stp does
# not switch by itself), so a scan of the other instance selects it first.
set link [expr {![catch {device_virtual_ir_shift -instance_index 1 -ir_value 1 -no_captured_ir_value}]}]
device_virtual_ir_shift -instance_index 0 -ir_value 1 -no_captured_ir_value
set selected 0
proc select_instance {i} {
  if {$::selected != $i} {
    device_virtual_ir_shift -instance_index $i -ir_value 1 -no_captured_ir_value
    set ::selected $i
  }
}

proc serve {chan addr client_port} {
  global width hw dev usercode
  # one write per response line: a link response (up to 33 kbit, 8 KB of hex)
  # split at the default 4 KB buffer leaves a small second segment that
  # Nagle holds until the client's delayed ACK (40 ms a scan)
  fconfigure $chan -buffering line -translation lf -buffersize 65536
  puts $chan "READY $hw $dev usercode=$usercode"
  while {[gets $chan line] >= 0} {
    set cmd [lindex $line 0]
    if {$cmd eq "S"} {
      if {[catch {select_instance 0
                  device_virtual_dr_shift -instance_index 0 -length $width \
                    -dr_value [lindex $line 1] -value_in_hex} r]} {
        puts $chan "E $r"
      } else {
        puts $chan "R $r"
      }
    } elseif {$cmd eq "L"} {
      # "L <bits> <hex>": one scan of the host link (instance 1)
      if {!$::link} {
        puts $chan "E no host link in this image"
      } elseif {[catch {select_instance 1
                        device_virtual_dr_shift -instance_index 1 -length [lindex $line 1] \
                    -dr_value [lindex $line 2] -value_in_hex} r]} {
        puts $chan "E $r"
      } else {
        puts $chan "R $r"
      }
    } elseif {$cmd eq "Q"} {
      break
    }
  }
  close $chan
  set ::done 1
}
set server [socket -server serve -myaddr 127.0.0.1 $port]
vwait ::done
close $server
device_unlock
close_device
