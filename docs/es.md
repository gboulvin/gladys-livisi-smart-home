# LIVISI Smart Home

Controlador LIVISI SHC (ex RWE/innogy): termostatos, enchufes, persianas, sensores

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **LIVISI Smart Home** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e indique:

- **Dirección del SHC**: la dirección IP de su controlador LIVISI Smart Home (asígnele una dirección fija en el router).
- **Contraseña del SHC**: la contraseña local del controlador.

Guarde: la integración inicia sesión en el SHC **directamente en su red local** (puerto 8080, sin nube LIVISI ni cuenta) y muestra su estado. El botón **Probar la conexión y actualizar los dispositivos** comprueba la conexión y cuenta los dispositivos.

## Uso

Enchufes, interruptores, termostatos (temperatura objetivo, temperatura, humedad), sensores de ventana/puerta, persianas y emisores de pared aparecen en la pestaña **Descubrimiento**. Añádalos a sus paneles y escenas. Los cambios hechos en el SHC o en el dispositivo llegan a Gladys en tiempo real mediante el flujo de eventos del SHC; si la conexión se cae, la integración se reconecta sola.

Propiedades admitidas: encendido/apagado, temperatura objetivo, temperatura, humedad, abierto/cerrado, posición de la persiana, pulsaciones de los botones de pared. Los dispositivos sin ninguna de ellas (el propio SHC) se ignoran.

## Escenas y paneles

**Disparadores**

- _Ventana o puerta abierta/cerrada_: un sensor de apertura cambia de estado.
- _Dispositivo perdido o recuperado_: un dispositivo deja de ser accesible o vuelve a serlo.
- _Pulsador de pared pulsado_: se pulsa un botón de un emisor de pared (corta o larga).

**Acciones**

- _Ajustar la temperatura de un termostato_ (salida `applied`).
- _Ajustar la posición de una persiana_, de 0 a 100 % (salida `applied`).
- _Actualizar los dispositivos del SHC_ (salida `devices`).

**Widget**: _Estado del SHC_ muestra la conexión, el número de dispositivos, los inaccesibles, una temperatura en directo y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-livisi-smart-home/issues).
