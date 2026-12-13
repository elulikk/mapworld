# Mejoras

- 2026-12-03: atajos de teclado de zoom (`+`, `-`, `0` para ver todo el mapa) con tooltips en los botones, para no depender del mouse al editar.
- 2026-12-04: atajos de teclado para cambiar de herramienta (`V` mover, `H` mano, `E` borrar), con la letra en el tooltip; complementa los atajos de zoom y agiliza la edición.
- 2026-12-05: aviso (toast) al deshacer/rehacer con cuántos pasos quedan; antes Ctrl+Z era silencioso y no se sabía si había hecho algo o si se acabó el historial.
- 2026-12-07: aviso (toast) al borrar el objeto seleccionado con Supr/Backspace, con la pista de Ctrl+Z; antes el borrado por teclado era silencioso.
- 2026-12-08: botón ⓘ "Acerca de" en la barra superior con versión, crédito a Tiniebla Studio, link a la página y changelog de novedades (se cierra con Esc, clic afuera o Cerrar); la app no tenía Acerca de ni changelog, que es regla para todas las apps. Se subió la versión del caché del service worker para que llegue a la PWA.
- 2026-12-08: el tooltip del botón Guardar ahora indica el atajo Ctrl+S (ya existía pero no se descubría); entrada en el changelog y caché del service worker a v3.
- 2026-12-09: aviso (toast) al duplicar un objeto (Ctrl+D o botón), con la pista de Ctrl+Z; era la última acción de edición silenciosa. Changelog actualizado y caché del service worker a v4.
- 2026-12-10: ventana "Atajos de teclado" que se abre con `?` (o desde Acerca de) y lista todos los atajos agrupados; ya había muchos atajos pero solo se descubrían por tooltips. Changelog, versión v1.2 y caché del service worker a v5.
- 2026-12-11: al abrir la app avisa con un toast que se recuperó el último mapa (antes aparecía sin explicación), y el autoguardado se hace al instante al cerrar u ocultar la app (antes esperaba 700 ms y se podía perder el último cambio, sobre todo en el celular). Changelog, versión v1.3 y caché del service worker a v6.
- 2026-12-12: atajos Ctrl+O (abrir mapa) y Ctrl+E (exportar PNG), con el atajo en los tooltips y en la ventana de atajos; Guardar ya tenía Ctrl+S pero las otras dos acciones de archivo más usadas no. Changelog, versión v1.4 y caché del service worker a v7.
- 2026-12-13: abrir un mapa arrastrando el archivo `.mapworld.json` a la ventana, con un recuadro punteado "Soltá el archivo para abrir el mapa" mientras se arrastra; antes había que pasar por el botón Abrir y el selector de archivos. Al abrir (por botón o arrastre) ahora encuadra el mapa y el aviso dice el nombre y la pista de Ctrl+Z. Changelog, ventana de atajos, tooltip de Abrir, versión v1.5 y caché del service worker a v8.
