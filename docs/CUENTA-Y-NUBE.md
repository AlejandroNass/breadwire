# La cuenta y la nube · puesta en marcha y averías

Fecha: **27 de octubre de 2026**. Para quien tenga que arreglar el inicio de
sesión desde los paneles (Google Cloud, Supabase, Vercel) sin haberlo montado.

La idea que hay que tener clara antes de nada: **el código de la app no guarda
ni un dato de Google.** El `client_id` y el `secret` viven en el panel de
Supabase, y es Supabase quien habla con Google. Por eso un error de Google no
se arregla tocando el repositorio.

---

## 1. El camino de una entrada, en orden

```
login.html
   │  session.signInWithGoogle()
   ▼
GET https://rmiucqnqducjzfeooywg.supabase.co/auth/v1/authorize?provider=google&redirect_to=…
   │  302
   ▼
accounts.google.com  ──(aquí se ve «Acceso bloqueado» si el cliente no existe)
   │  vuelve con ?code=
   ▼
https://rmiucqnqducjzfeooywg.supabase.co/auth/v1/callback
   │  canjea el código, crea la sesión
   ▼
home.html?code=…   →  js/auth/session.js limpia la URL
```

Con el enlace por correo el camino es el mismo pero sin Google: `signInWithOtp`
manda un correo con un enlace que vuelve a la página pedida.

## 2. Los cuatro datos y dónde vive cada uno

| Dato | Dónde se pega | ¿Es secreto? |
| --- | --- | --- |
| `SUPABASE_URL` (`https://rmiucqnqducjzfeooywg.supabase.co`) | `supabase/cloud.json` → el build lo inyecta en `dist/js/auth/config.js` | No |
| `SUPABASE_ANON_KEY` (`sb_publishable_…`) | igual | No (lo protege RLS) |
| **Google `Client ID`** | **panel de Supabase** → Authentication → Providers → Google | No, pero no va en el repo |
| **Google `Client Secret`** | igual | **Sí** |

En el repo `js/auth/config.js` va **vacío a propósito**: sin esos dos valores la
app no descarga el SDK, no hace ni una petición y todo se queda en
`localStorage`. Hay una sonda que lo comprueba.

## 3. Puesta en marcha, panel por panel

### Google Cloud

1. **APIs & Services → Credentials → Create credentials → OAuth client ID**,
   tipo **Web application**.
2. *Authorized JavaScript origins*: `https://breadwire-beta.vercel.app`
3. *Authorized redirect URI* — **ojo, el de Supabase, no el de la app**:

   ```
   https://rmiucqnqducjzfeooywg.supabase.co/auth/v1/callback
   ```

4. Copiar **Client ID** y **Client Secret**.
5. **Google Auth Platform → Audience**: si la app está en **Prueba**, sólo
   entran las cuentas añadidas a mano como *test users*. Para que entre
   cualquiera hay que **publicarla**. Es lo que más muerde y no se ve desde
   fuera: el síntoma es «esta app no está verificada» o «acceso bloqueado»
   justo después de elegir la cuenta.

### Supabase

1. **Authentication → Providers → Google**: habilitar, pegar ID y secreto.
2. **Authentication → URL Configuration**:
   - *Site URL*: `https://breadwire-beta.vercel.app`
   - *Redirect URLs*: `https://breadwire-beta.vercel.app/**` (y
     `http://localhost:3000/**` para trabajar en local)
3. **Authentication → Emails → SMTP Settings**: servidor propio. Sin esto, el
   correo de serie deja **2 correos por hora** por proyecto (ver §4.2).

### Vercel

Las dos variables del asistente y la del proxy: `GEMINI_API_KEY`,
`GROQ_API_KEY` y `SUPABASE_JWT_SECRET`. El build lee `supabase/cloud.json`
para la URL y la clave pública.

## 4. Las dos averías, con su síntoma exacto

### 4.1 «Acceso bloqueado: error de autorización · Error 401: invalid_client»

**Qué significa**: el `client_id` que Supabase manda a Google **no existe** en
ningún proyecto de Google Cloud. No es un fallo de la aplicación: la app ya no
está en la conversación cuando aparece esa pantalla.

**Cómo ver qué ID se está mandando**, sin abrir el navegador:

```bash
curl -s -o /dev/null -D - \
  "https://rmiucqnqducjzfeooywg.supabase.co/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fbreadwire-beta.vercel.app%2Fhome.html" \
  | grep -i location
```

Devuelve la URL de Google con `client_id=…` dentro. **El 27 oct de 2026**
devolvía:

```
client_id=307038711146-2g24b7qfq1qc5ss1v14jsqdr92a0br.apps.googleusercontent.com
```

**Las tres causas posibles** (desde fuera se ven igual):

1. El cliente OAuth se borró en Google Cloud.
2. El ID se pegó mal en Supabase — los de Google son más largos; un carácter
   perdido al final da exactamente este error.
3. El proyecto entero de Google Cloud se borró.

**Arreglo**: crear el cliente otra vez (§3), **con el secreto nuevo**, y
pegarlo en Supabase. Si el proyecto de Google Cloud ya no existe, hay que
publicar también la pantalla de consentimiento.

### 4.2 «Se han pedido demasiados enlaces seguidos…» (antes: «Could not sign in»)

**Qué significa**: el envío de correo devolvió **429
`over_email_send_rate_limit`**. El servicio de correo de serie de Supabase deja
**2 correos por hora** por proyecto y es *best-effort*: no es un tope que se
pueda subir, se quita poniendo SMTP propio.

**Cómo comprobarlo**:

```bash
KEY=$(node -e "console.log(require('./supabase/cloud.json').anonKey)")
URL=$(node -e "console.log(require('./supabase/cloud.json').url)")
curl -s -X POST "$URL/auth/v1/otp" -H "apikey: $KEY" \
  -H "Content-Type: application/json" \
  -d '{"email":"tu@correo.com","create_user":true}' -w "\nHTTP %{http_code}\n"
```

`HTTP 200` = el correo salió. `HTTP 429` con `over_email_send_rate_limit` = el
tope. Cualquier otro código trae su `error_code` en el cuerpo.

**Arreglo**: Authentication → Emails → SMTP Settings. Sirve cualquiera de los
tres, y los tres son gratis para este volumen: **Brevo** (300 al día, basta con
verificar un remitente, no hace falta dominio), **Resend** (3 000 al mes, pide
verificar el dominio) o **Gmail** con contraseña de aplicación
(`smtp.gmail.com`, puerto 465). Para un dominio de universidad conviene mirar
además la carpeta de spam.

### 4.3 Otras dos que aparecen al principio

| Síntoma | Qué es | Arreglo |
| --- | --- | --- |
| Vuelve a `login.html` con «No se pudo iniciar sesión» y la URL trae `?error=…` | La vuelta de Google no está en *Redirect URLs* de Supabase | Añadirla (§3, Supabase punto 2) |
| `redirect_uri_mismatch` en Google | El *Authorized redirect URI* no es exactamente el de Supabase | Copiarlo carácter a carácter; termina en `/auth/v1/callback` |

## 5. Comprobar que está bien, en tres comandos

```bash
# 1 · el build inyectó la configuración (si dice «abcdefghijkl», no la inyectó)
curl -s https://breadwire-beta.vercel.app/js/auth/config.js | grep SUPABASE_URL

# 2 · Google: 302 a accounts.google.com con un client_id real
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" \
  "https://rmiucqnqducjzfeooywg.supabase.co/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fbreadwire-beta.vercel.app%2Fhome.html"

# 3 · el correo: 200 y no 429 (el comando de §4.2)
```

Y en la app: abrir en **ventana de incógnito** (la bienvenida sólo se enseña una
vez: `login.html` se aparta a `home.html` si ya está la marca
`breadwire.welcome.v1`).

## 6. Lo que la app sí controla

- `js/auth/config.js` vacío → modo local, sin SDK y sin peticiones.
- `js/auth/session.js` · `otpMessage()` traduce el error del SDK a una frase
  útil: 429 → «demasiados enlaces», proveedor apagado → «acceso con correo
  desactivado», correo rechazado → «escribe un correo válido», y sólo lo
  desconocido cae en «No se pudo iniciar sesión».
- `js/auth/session.js` · `cleanAuthUrl()` quita el `?code=` al volver, para que
  recargar no canjee un código gastado.
- `js/auth/client.js` pide el SDK con `import()` dinámico: 218 KB que **el
  diseño dice** que sólo se descargan al entrar. **Medido el 28 oct en el
  paquete, no es lo que pasa**: con las claves puestas, las doce páginas se lo
  bajan al arrancar, porque `initTheme()` monta el bloque de cuenta y eso
  restaura la sesión. Con `config.js` vacío no se pide nunca —y por eso no se
  veía—. Es el mayor ahorro suelto que queda en la portada y el esquema;
  está anotado en `planes/ESTADO.md` §4.
