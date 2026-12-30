- `studio.mp3` y casi toda `percusion.mp3`: Virtuosity Drums, de Versilian Studios y Karoryfer (https://github.com/sfzinstruments/virtuosity_drums), dominio público (CC0 1.0).
- Palmas de `percusion.mp3`: Body Percussion (https://github.com/sfzinstruments/body_percussion), CC0 1.0.
- `rock.mp3`: MuldjordKit, de Lars Muldjord (https://www.drumgizmo.org), versión estéreo de FreePats, licencia CC BY 4.0. Cambios: se eligieron golpes, se ecualizaron y se pasaron a MP3. **Obliga a dar crédito**: toda canción publicada con esta batería debe llevar en sus créditos «Drum samples provided by DrumGizmo.org».
- `latina.mp3`: VCSL, de Versilian Studios (https://github.com/sgossner/VCSL), CC0 1.0. El timbal sale de un redoblante sin bordonera, el alegre y el llamador de un quinto, y la tambora de un bombo. La guacharaca está fabricada raya por raya.
- `bateristas.json`: Groove MIDI Dataset v1.0.0 (https://magenta.tensorflow.org/datasets/groove), de Google LLC, licencia CC BY 4.0. Cambios: se escogieron pedazos de hasta cuatro compases, los golpes se pasaron a la cuadrícula de 16 pasos con su demora, y se dejaron por fuera los que no van en 4/4. **Obliga a dar crédito**: está al pie de la biblioteca, en la pantalla. Se rehace con `herramientas/bateristas.js`.
- `cajon.mp3` (cajón y palmas): VCSL, de Versilian Studios (https://github.com/sgossner/VCSL), CC0 1.0. Cambios: se escogieron golpes, se ecualizaron y se acortaron.
- `urbana.mp3` y `club.mp3`: fabricadas por el estudio, onda por onda. No llevan grabaciones de nadie.
- `caja-*.mp3` (Caja de ritmos): fabricadas por el estudio, onda por onda, sin muestras de otras máquinas. La Latina y las palmas de la África reúsan las grabaciones CC0 de `percusion.mp3`, `latina.mp3` y `cajon.mp3`. Se rehacen con `herramientas/cajas.py`.

Se rehacen con `herramientas/baterias.py`; la latina, con `herramientas/latinos.py`. El cajón, la urbana y la club, con `herramientas/maquinas.py`.
