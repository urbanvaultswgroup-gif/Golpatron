# GolPatrón Tester Manual / Manual del Tester de GolPatrón

---

## 🇬🇧 ENGLISH VERSION

### Welcome to GolPatrón Testing
Thank you for participating in the official testing phase of GolPatrón. This application is designed to be a "Tactical Football Command Center" offering real-time data, immersive visual themes, and community chat. Your testing will help ensure a flawless match-day experience.

---

### 1. Getting Started
**Objective:** Verify onboarding, authentication, and profile initialization.
*   **Step 1:** Open the application URL in a mobile browser or desktop browser (responsive mode recommended).
*   **Step 2:** Observe the "Cinematic Splash" screen. Ensure the GolPatrón logo and tactical animations render smoothly.
*   **Step 3:** You will be prompted to enter a **Username**. Enter a test name and select your favorite **Club** from the grid.
*   **Step 4:** Tap "Entrar al Centro de Comando" (Enter Command Center).
*   **Expected Result:** You should seamlessly transition to the main dashboard. The app's atmosphere (colors, background layer, glow) should immediately update to reflect your chosen club's tactical theme.

---

### 2. Tactical HUD Features
**Objective:** Validate the Live Feed, Matches, and Standings (Torneos).
*   **Step 1:** On the bottom navigation bar, tap the **"Partidos"** (Home) icon.
*   **Step 2:** Observe the top telemetry bar indicating "SISTEMA TÁCTICO ACTIVO" and the "Sincronizado" (Synced) timestamp. It should periodically reset (every 30 seconds) indicating new data fetches from the server.
*   **Step 3:** Review the list of matches. If there are live matches, you should see pulsing indicators. If no live matches are available, upcoming fixtures should be displayed.
*   **Step 4:** Tap the **"Torneos"** (Trophy) icon in the bottom navigation.
*   **Step 5:** Review the Liga MX standings. Verify that points, goal difference (DG), and matches played (PJ) are rendered correctly in the tactical table format.
*   **Expected Result:** Football data should look pristine without layout breaking. Data shouldn't be empty (fallback dummy data or upcoming fixtures should appear if API returns empty).

---

### 3. Chat & Community
**Objective:** Test real-time messaging, club badges, and haptic feedback.
*   **Step 1:** Tap the **"Chat"** (Message) icon on the bottom navigation.
*   **Step 2:** Type a message into the tactical input field and press send.
*   **Step 3:** Verify that your message appears instantly. Your club badge and username should be visible with a distinct color matching your allegiance.
*   **Step 4:** Test the "Tactico" (+ tactico) reaction button on any message. You should feel a slight haptic buzz (if on mobile) and the counter should increase.
*   **Expected Result:** Messages should send fast. No overlapping text. Scrolling should automatically pin to the latest message.

---

### 4. Atmosphere Settings & Match Alerts
**Objective:** Ensure UI changes dramatically and audio/haptic alerts work.
*   **Step 1:** Tap the **"Perfil"** (User) icon in the bottom navigation.
*   **Step 2 (Themes):** Scroll to "Atmósfera" (Atmosphere). Switch between "América", "Chivas", "Internacional", "México", and other club themes.
*   **Check:** The **ENTIRE** app shell, background lighting, panels, and glows must change immediately. It shouldn't just change button colors.
*   **Step 3 (Alerts):** Toggle the "Alertas de Gol (Audio)" and "Vibración Háptica".
*   **Step 4:** Toggle "Comentarista en goles" on and off.
*   **Expected Result:** Theme switches should be completely immersive. Audio settings should save automatically to your profile.

---

### 5. Real-Time Data Sync Testing
**Objective:** Verify that the server's Firebase pipeline updates clients correctly.
*   **Step 1:** Keep the "Partidos" tab open.
*   **Step 2:** Look at the sync indicator at the top right of the screen (e.g., "Hace 5s"). Wait for it to hit 30s.
*   **Step 3:** The app should briefly show "SYNCHRONIZING..." and then reset to "Sincronizado al instante".
*   **Expected Result:** The app should not crash or show white screens during background API polling.

---

### 6. Troubleshooting
*   **Data not loading?** Check your internet connection. The app will show "Datos simulados" if it cannot reach the API.
*   **No sound on goals?** Mobile browsers require you to interact (tap) with the screen at least once before audio can play. Ensure your phone isn't on Silent mode.
*   **Haptics not working?** iOS requires haptics to be enabled in System Settings. Some older Android devices may not support the Vibration API.

---
---

## 🇪🇸 VERSIÓN EN ESPAÑOL

### Bienvenido a las Pruebas de GolPatrón
Gracias por participar en la fase de pruebas oficial de GolPatrón. Esta aplicación está diseñada para ser un "Centro de Comando Táctico de Fútbol", ofreciendo datos en tiempo real, temas visuales inmersivos y chat de comunidad. Tus pruebas nos ayudarán a garantizar una experiencia impecable.

---

### 1. Primeros Pasos
**Objetivo:** Verificar el registro inicial, autenticación e inicialización del perfil.
*   **Paso 1:** Abre el enlace de la aplicación en tu navegador móvil (se recomienda modo móvil).
*   **Paso 2:** Observa la pantalla "Cinematic Splash". Verifica que el logo de GolPatrón y las animaciones tácticas se rendericen con fluidez.
*   **Paso 3:** Se te pedirá ingresar un **Nombre de Usuario**. Escribe un nombre y selecciona tu **Club** favorito en la cuadrícula.
*   **Paso 4:** Toca "Entrar al Centro de Comando".
*   **Resultado Esperado:** Debes pasar fluidamente al dashboard principal. La atmósfera (colores, fondo, iluminación) debe actualizarse de inmediato para reflejar el tema de tu club seleccionado.

---

### 2. Funciones del HUD Táctico
**Objetivo:** Validar Feed en Vivo, Partidos y Posiciones (Torneos).
*   **Paso 1:** En la barra de navegación inferior, toca el ícono de **"Partidos"** (Inicio).
*   **Paso 2:** Observa la barra de telemetría superior que indica "SISTEMA TÁCTICO ACTIVO". El contador de sincronización debe reiniciarse cada 30 segundos.
*   **Paso 3:** Revisa la lista de partidos. Si hay partidos en vivo, verás indicadores de pulso. Si no, se mostrarán los próximos encuentros.
*   **Paso 4:** Toca el ícono de **"Torneos"** (Trofeo).
*   **Paso 5:** Revisa la tabla de Liga MX. Valida que los puntos, diferencia de goles (DG) y partidos jugados (PJ) se vean alineados.
*   **Resultado Esperado:** Los datos deben verse nítidos y sin errores visuales. Si no hay datos, deben aparecer datos de reserva o próximos encuentros.

---

### 3. Chat y Comunidad
**Objetivo:** Probar mensajería en tiempo real, escudos y retroalimentación háptica.
*   **Paso 1:** Toca el ícono de **"Chat"**.
*   **Paso 2:** Escribe un mensaje en el campo táctico y envíalo.
*   **Paso 3:** Verifica que aparezca al instante. Tu escudo y nombre deben verse con los colores de tu facción.
*   **Paso 4:** Prueba el botón de reacción "+ táctico" en cualquier mensaje. Deberías sentir una vibración (en móviles).
*   **Resultado Esperado:** Envío rápido sin solapamiento de textos. El scroll debe bajar automáticamente con cada mensaje nuevo.

---

### 4. Configuración de Atmósfera y Alertas de Partidos
**Objetivo:** Validar el sistema global de temas y preferencias de audio.
*   **Paso 1:** Toca el ícono de **"Perfil"** (Usuario).
*   **Paso 2 (Temas):** Baja a la sección "Atmósfera". Cambia entre temas como "América", "Chivas", "Internacional", "México", etc.
*   **Revisión:** TODA la interfaz (fondo, luces, paneles) debe cambiar de comportamiento, no solo los colores de los botones.
*   **Paso 3 (Alertas):** Enciende/apaga "Alertas de Gol (Audio)" y "Vibración Háptica".
*   **Paso 4:** Enciende/apaga "Comentarista en goles".
*   **Resultado Esperado:** Transiciones de atmósfera inmersivas e instantáneas. Opciones guardadas automáticamente.

---

### 5. Prueba de Sincronización en Tiempo Real
**Objetivo:** Verificar que en el fondo la data se refrezca correctamente desde Firebase.
*   **Paso 1:** Mantén la app abierta en "Partidos".
*   **Paso 2:** Mira el indicador de sincronización en la parte superior derecha de la pantalla.
*   **Paso 3:** Al llegar a los 30 segundos, debería decir "SYNCHRONIZING..." y volver a "0s".
*   **Resultado Esperado:** La app no debe congelarse o mostrar pantalla blanca durante el llamado a la API de fondo.

---

### 6. Solución de Problemas
*   **¿Los datos no cargan?** Revisa tu conexión a internet. La app muestra "Datos simulados" o próximos partidos si no puede contactar a la API.
*   **¿El audio de gol no suena?** El navegador móvil requiere que toques la pantalla al menos una vez antes de poder emitir sonidos. Verifica no estar en modo silencio.
*   **¿La vibración no funciona?** En iOS debe estar activada desde configuración. Algunos Androids o modos de ahorro de energía bloquean la API de vibración.

---
_Manual generated by GolPatrón AI Systems - May 2026_
