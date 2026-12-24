/**
 * Genera las imágenes de la ficha de Google Play en docs/tienda/ (portada, ícono y capturas).
 * Uso: npm run dev (en otra terminal) y luego: node herramientas/tienda.cjs
 * Necesita Playwright con Chromium.
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const URL_APP = 'http://localhost:5173/mi-negocio-app/', SALIDA = path.join(__dirname, '../docs/tienda/');
const icono = fs.readFileSync(path.join(__dirname, '../public/icono.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
const letra = "font-family:Inter,'Noto Sans',system-ui,sans-serif";
const b64 = (b) => `data:image/png;base64,${b.toString('base64')}`;

(async () => {
  const nav = await chromium.launch();
  const app = await (await nav.newContext({ viewport: { width: 360, height: 660 }, deviceScaleFactor: 2.5, colorScheme: 'light', locale: 'es-HN', timezoneId: 'America/Tegucigalpa' })).newPage();
  app.setDefaultTimeout(15000);
  const B = (n) => app.getByRole('button', { name: n });
  const foto = async () => { await app.waitForTimeout(450); return b64(await app.screenshot()); };
  const entrar = async (negocio) => {
    await app.goto(URL_APP); await app.evaluate(() => sessionStorage.clear()); await app.reload();
    await B(negocio).first().click(); await B(/Dueñ/).first().click();
    for (const c of '1234') await app.getByRole('button', { name: c, exact: true }).last().click();
    await app.getByText('Hoy vendió').waitFor();
  };
  await app.goto(URL_APP); await B('Cargar datos de ejemplo').click(); await B(/MotoRepuestos/).first().waitFor({ timeout: 60000 }); // El último de los seis.
  await app.waitForTimeout(1000);
  const tomas = [];
  await entrar(/Combustible/);
  tomas.push(['Las cuentas de su negocio, claras cada día', await foto()]);
  await B('Vendí').click(); tomas.push(['Toque lo que vendió', await foto()]);
  await B(/Gasolina súper/).click(); await app.getByRole('button', { name: '3', exact: true }).last().click();
  tomas.push(['La app hace la cuenta por usted', await foto()]);
  await B(/^Seguir/).click(); tomas.push(['Efectivo, a crédito o como le paguen', await foto()]);
  await B(/^Guardar/).click(); await app.locator('main .grid button').first().click(); tomas.push(['Le dice cuánto dar de vuelto', await foto()]);
  await B('Ir al inicio').click(); await B(/^Me pagaron/).click(); await app.getByText('¿Quién le pagó?').waitFor(); tomas.push(['Sepa quién le debe y cuánto', await foto()]);
  await entrar(/Perfumería/); await app.getByRole('link', { name: 'Ganancias' }).click(); await B('Semana').click(); tomas.push(['Vea cuánto ganó esta semana', await foto()]);
  await entrar(/Agua/); await B(/^Cerrar el día/).click(); for (const [b, n] of [[500, 1], [100, 3], [50, 2]]) for (let i = 0; i < n; i++) await app.getByRole("button", { name: `Uno más de L ${b}`, exact: true }).click();
  tomas.push(['Cuente el dinero y cierre su día', await foto()]);

  const p = await (await nav.newContext({ viewport: { width: 1080, height: 1920 } })).newPage();
  const colores = ['#1d4ed8', '#1e40af', '#0f766e', '#1d4ed8', '#15803d', '#1e40af', '#7e22ce', '#155e75'];
  for (const [i, [texto, img]] of tomas.entries()) {
    await p.setContent(`<body style="margin:0;height:1920px;background:${colores[i]};${letra};overflow:hidden;color:#fff;text-align:center">
      <h1 style="margin:90px 70px 0;height:250px;font-size:84px;line-height:1.12;font-weight:800;display:flex;align-items:center;justify-content:center">${texto}</h1>
      <div style="margin:50px auto 0;width:828px;border:18px solid #0f172a;border-radius:72px;overflow:hidden;box-shadow:0 40px 90px #0007;line-height:0"><img src="${img}" style="width:828px"></div></body>`);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${SALIDA}captura-${i + 1}.png` });
  }
  await p.setViewportSize({ width: 1024, height: 500 });
  await p.setContent(`<body style="margin:0;width:1024px;height:500px;background:linear-gradient(120deg,#1e40af,#1d4ed8 60%,#2563eb);${letra};color:#fff;overflow:hidden;position:relative">
    <div style="position:absolute;left:64px;top:96px;width:560px"><div style="display:flex;align-items:center;gap:24px"><div style="width:112px;height:112px;border-radius:26px;overflow:hidden;box-shadow:0 0 0 4px #ffffff40">${icono.replace('<svg', '<svg width="112" height="112"')}</div><b style="font-size:76px;letter-spacing:-2px">Caja Clara</b></div>
    <p style="font-size:37px;line-height:1.3;margin:36px 0 0;font-weight:600">Lleve las cuentas de su negocio sin complicarse</p><p style="font-size:27px;margin:20px 0 0;opacity:.9">Funciona sin internet</p></div>
    <img src="${tomas[0][1]}" style="position:absolute;right:70px;top:54px;width:290px;border:9px solid #0f172a;border-radius:34px;transform:rotate(5deg);box-shadow:0 24px 60px #0008"></body>`);
  await p.waitForTimeout(150); await p.screenshot({ path: `${SALIDA}portada-1024x500.png` });
  fs.copyFileSync(path.join(__dirname, '../public/icono-512.png'), `${SALIDA}icono-512.png`);
  await nav.close();
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
