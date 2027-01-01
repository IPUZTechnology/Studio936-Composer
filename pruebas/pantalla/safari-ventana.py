# Una ventana de WebKit que sí guarda en el disco, como Safari. La que maneja WebKitWebDriver es privada y no guarda archivos.
# Recibe una orden JSON por línea: {"js": "..."}, {"url": "..."}, {"foto": "ruta"}, {"borra": 1} (todo lo guardado) o {"size": [ancho, alto]}. Responde una línea JSON.
import sys, json, threading, gi
gi.require_version('WebKit2', '4.1'); gi.require_version('Gtk', '3.0')
from gi.repository import WebKit2 as W, Gtk, GLib
manager = W.WebsiteDataManager(base_data_directory=sys.argv[1] + '/datos', base_cache_directory=sys.argv[1] + '/cache')
view = W.WebView.new_with_context(W.WebContext.new_with_website_data_manager(manager))
win = Gtk.Window(); win.set_decorated(False); win.add(view); win.set_default_size(1194, 834); win.show_all()
say = lambda v: (sys.stdout.write(json.dumps(v) + '\n'), sys.stdout.flush())
def done(v, r, _):
    try: say(json.loads(v.call_async_javascript_function_finish(r).to_string()))
    except Exception as e: say('ERR ' + str(e))
def shot(v, r, path):
    v.get_snapshot_finish(r).write_to_png(path); say(True)
def order(o):
    if 'js' in o: view.call_async_javascript_function('return JSON.stringify((await (async()=>{' + o['js'] + '})())??null)', -1, None, None, None, None, done, None)
    elif 'url' in o: view.load_uri(o['url']); say(True)
    elif 'size' in o: win.resize(*o['size']); say(True)
    elif 'borra' in o: manager.clear(W.WebsiteDataTypes.ALL, 0, None, lambda m, r: say(m.clear_finish(r)))
    elif 'foto' in o: view.get_snapshot(W.SnapshotRegion.VISIBLE, W.SnapshotOptions.NONE, None, shot, o['foto'])
def listen():
    for line in sys.stdin: GLib.idle_add(order, json.loads(line))
    GLib.idle_add(Gtk.main_quit)
threading.Thread(target=listen, daemon=True).start()
Gtk.main()
