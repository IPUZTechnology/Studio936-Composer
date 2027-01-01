# . pruebas/tarjeta.sh — una tarjeta de mentira con 10 entradas, para probar en Linux sin aparato.
export XDG_RUNTIME_DIR=/tmp/xdg; mkdir -p $XDG_RUNTIME_DIR; chmod 700 $XDG_RUNTIME_DIR
pulseaudio --check 2>/dev/null || pulseaudio --start --exit-idle-time=-1 --daemonize=yes 2>&1 | tail -2
pactl list short sinks | grep -q flow || { M=front-left,front-right,rear-left,rear-right,front-center,lfe,side-left,side-right,aux0,aux1
pactl load-module module-null-sink sink_name=salida rate=48000 >/dev/null; pactl load-module module-null-sink sink_name=flow rate=48000 channels=10 channel_map=$M >/dev/null
pactl load-module module-remap-source master=flow.monitor source_name=flow8 channels=10 channel_map=$M remix=no source_properties=device.description=FLOW8 >/dev/null; pactl set-default-sink salida; pactl set-default-source salida.monitor; }
pactl list short sources
gcc -shared -fPIC -o /tmp/diez.so pruebas/diez-canales.c -ldl && sed -i 's/_ZdlPvm/_ZdlPvx/g' node_modules/audify/build/Release/audify.node && export DIEZ=/tmp/diez.so
