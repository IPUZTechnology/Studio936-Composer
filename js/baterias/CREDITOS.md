- `studio.mp3` y casi toda `percusion.mp3`: Virtuosity Drums, de Versilian Studios y Karoryfer (https://github.com/sfzinstruments/virtuosity_drums), dominio público (CC0 1.0).
- Palmas de `percusion.mp3`: Body Percussion (https://github.com/sfzinstruments/body_percussion), CC0 1.0.
- `rock.mp3`: MuldjordKit, de Lars Muldjord (https://www.drumgizmo.org), versión estéreo de FreePats, licencia CC BY 4.0. Cambios: se eligieron golpes, se ecualizaron y se pasaron a MP3. **Obliga a dar crédito**: toda canción publicada con esta batería debe llevar en sus créditos «Drum samples provided by DrumGizmo.org».
- `latina.mp3`: VCSL, de Versilian Studios (https://github.com/sgossner/VCSL), CC0 1.0. El timbal sale de un redoblante sin bordonera, el alegre y el llamador de un quinto con ataque de darbuka, y la tambora de un tom de piso y un bombo. La guacharaca se arma raya por raya con las de un güiro. Cambios: se mezclaron, se ecualizaron y se acortaron.
- `bateristas.json`: Groove MIDI Dataset v1.0.0 (https://magenta.tensorflow.org/datasets/groove), de Google LLC, licencia CC BY 4.0. Cambios: se escogieron pedazos de hasta cuatro compases, los golpes se pasaron a la cuadrícula de 16 pasos con su demora, y se dejaron por fuera los que no van en 4/4. **Obliga a dar crédito**: está al pie de la biblioteca, en la pantalla. Se rehace con `herramientas/bateristas.js`.
- `cajon.mp3` (cajón y palmas): VCSL, de Versilian Studios (https://github.com/sgossner/VCSL), CC0 1.0. Cambios: se escogieron golpes, se ecualizaron y se acortaron.
- `urbana.mp3` y `club.mp3`: fabricadas por el estudio, onda por onda. No llevan grabaciones de nadie.
- `africa.mp3` (yembé, dundunes, campana de hierro, shékere, agogó y tambor que habla): fabricada por el estudio, onda por onda. No lleva grabaciones de nadie. Se rehace con `herramientas/africa.py`.
- `bongos.mp3`: las grabaciones CC0 de bongó de `percusion.mp3` (Virtuosity Drums) y `latina.mp3` (VCSL), con el ataque y el aro de los bongós de **FluidR3 GM**, de Frank Wen, licencia MIT (aviso completo abajo). Cambios: se mezclaron, se afinaron, se ecualizaron y se acortaron. Se rehace con `herramientas/bongos.py`.
- `caja-*.mp3` (Caja de ritmos): fabricadas por el estudio, onda por onda, sin muestras de otras máquinas. La Latina y las palmas de la África reúsan las grabaciones CC0 de `percusion.mp3`, `latina.mp3` y `cajon.mp3`. Se rehacen con `herramientas/cajas.py`.

Se rehacen con `herramientas/baterias.py`; la latina, con `herramientas/latinos.py`. El cajón, la urbana y la club, con `herramientas/maquinas.py`.

## Aviso de licencia de FluidR3 GM

Copyright © 2000-2002, 2008 Frank Wen

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.
