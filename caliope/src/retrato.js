// El retrato de Calíope: la ilustración que hizo el Owner con Gemini (Nano Banana). Para cambiar de imagen basta cambiar el archivo y estas medidas, en puntos de la imagen (1024 × 1024).
const aqui = document.currentScript?.src || location.href;
export const RETRATO = new URL('caliope.webp', aqui).href, CARA = new URL('caliope-cara.webp', aqui).href;
export const LADO = 1024, CENTRO = [512, 527], ARO = 390;
// Los tramos del aro que se ven, en grados: donde pasan el pelo y la lira, el aro queda detrás.
export const TRAMOS = [[78, 151], [163, 245], [279, 343]];
// Las siete cuerdas, de la clavija al puente, y la mano que pasa por delante de ellas.
export const CUERDAS = [[699, 465, 597, 804], [715, 470, 612, 815], [731, 475, 628, 824], [747, 480, 645, 830], [763, 485, 645, 829], [780, 490, 664, 833], [798, 495, 682, 834]];
export const MANO = 'M500 700L560 672L598 634L612 640L640 640L684 632L694 646L668 660L690 672L706 682L702 694L708 706L690 716L650 716L690 730L690 744L650 752L600 768L560 800L500 800Z';
// Lo que titila: [x, y, tamaño].
export const BRILLOS = [[401, 211, 1.5], [330, 330, .6], [201, 575, 1], [267, 742, .9], [420, 737, .8], [340, 395, .7], [270, 545, .7], [430, 685, .6], [576, 480, .7], [789, 745, 1], [777, 768, .6], [650, 402, .9], [866, 462, .9], [455, 180, .6], [600, 505, .5], [225, 640, .6]];
