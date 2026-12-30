// El diablito de los afiches de Harvard, armado con geometría simple y vestido según el día.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NEGRO = 0x0b0416;

// La cara se dibuja en coordenadas 2D (x, y) y se proyecta sobre la esfera de la cabeza.
const enCara = (x, y, sobre = 0.01) =>
  V(x, y, Math.sqrt(Math.max(0, 1 - (x / 1.04) ** 2 - (y / 0.98) ** 2)) * 0.98 + sobre);

/** Tubo cuyo radio cambia a lo largo de la curva; sirve para cuernos, cejas, boca y gorro. */
function tubo(puntos, radio, material, tramos = 40) {
  const curva = new THREE.CatmullRomCurve3(puntos);
  const lados = 20;
  const geo = new THREE.TubeGeometry(curva, tramos, 1, lados, false);
  const pos = geo.attributes.position;
  const p = V(0, 0, 0);
  for (let i = 0; i <= tramos; i++) {
    const centro = curva.getPointAt(i / tramos);
    const r = radio(i / tramos);
    for (let j = 0; j <= lados; j++) {
      const n = i * (lados + 1) + j;
      p.fromBufferAttribute(pos, n).sub(centro).multiplyScalar(r).add(centro);
      pos.setXYZ(n, p.x, p.y, p.z);
    }
  }
  const grupo = new THREE.Group();
  grupo.add(new THREE.Mesh(geo, material));
  for (const t of [0, 1]) {
    const tapa = new THREE.Mesh(new THREE.SphereGeometry(Math.max(radio(t), 0.004), 16, 12), material);
    tapa.position.copy(curva.getPointAt(t));
    grupo.add(tapa);
  }
  return grupo;
}

const plastico = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3, ...extra });

/** Entorno con paneles de color: da los reflejos de luces de disco sin cargar un HDR. */
function entorno(renderer) {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0x1a0a3a);
  const panel = (color, fuerza, x, y, z, w, h) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    escena.add(m);
  };
  panel(0xffffff, 9, 0, 6, 3, 5, 3);
  panel(0xffffff, 3, -4, 3, 5, 2, 4);
  panel(0xff2fb3, 6, -6, 0, -1, 3, 6);
  panel(0x22c8ff, 6, 6, 1, 0, 3, 6);
  panel(0xffe600, 4, 3, -4, 4, 4, 2);
  panel(0x8f1bff, 5, 0, 0, -7, 9, 5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const textura = pmrem.fromScene(escena, 0.02).texture;
  pmrem.dispose();
  return textura;
}

function corazon(escala, grosor, material) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.95);
  s.bezierCurveTo(-0.5, -0.5, -1.15, -0.1, -1.05, 0.42);
  s.bezierCurveTo(-0.95, 0.95, -0.25, 0.98, 0, 0.48);
  s.bezierCurveTo(0.25, 0.98, 0.95, 0.95, 1.05, 0.42);
  s.bezierCurveTo(1.15, -0.1, 0.5, -0.5, 0, -0.95);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: grosor / escala, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24,
  });
  const m = new THREE.Mesh(geo, material);
  m.scale.setScalar(escala);
  return m;
}

const ACCESORIOS = {
  // Lunes: gorro de dormir
  lun() {
    const g = new THREE.Group();
    const lana = plastico(0xfff6d6, { roughness: 0.9, clearcoat: 0 });
    const borde = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.15, 20, 60), lana);
    borde.rotation.x = Math.PI / 2;
    borde.position.y = 0.72;
    const tela = plastico(0xffdd00, { roughness: 0.8, clearcoat: 0 });
    const gorro = tubo([V(0, 0.4, 0), V(0, 0.8, 0), V(0.12, 1.18, 0), V(0.5, 1.5, 0.02), V(1.0, 1.36, 0.08), V(1.22, 0.96, 0.12)],
      (t) => 0.67 * (1 - Math.max(0, t - 0.16) / 0.84) ** 0.95 + 0.05, tela, 70);
    const pompon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), lana);
    pompon.position.set(1.22, 0.88, 0.12);
    g.add(borde, gorro, pompon);
    g.rotation.x = -0.12;
    return g;
  },
  // Martes: lentes de corazón, como los de las despedidas
  mar() {
    const g = new THREE.Group();
    const marco = plastico(0xffffff, { roughness: 0.25 });
    const vidrio = plastico(0x2a0a4a, { roughness: 0.05, clearcoat: 1 });
    for (const lado of [-1, 1]) {
      const lente = new THREE.Group();
      const v = corazon(0.27, 0.03, vidrio);
      v.position.z = 0.075;
      lente.add(corazon(0.36, 0.06, marco), v);
      lente.position.set(lado * 0.42, 0.08, 0.95);
      lente.rotation.set(-0.04, lado * 0.3, lado * -0.06);
      g.add(lente);
      g.add(tubo([V(lado * 0.76, 0.16, 0.86), V(lado * 1.0, 0.16, 0.5), V(lado * 1.08, 0.12, 0)], () => 0.035, marco, 20));
    }
    g.add(tubo([V(-0.1, 0.16, 1.05), V(0, 0.2, 1.08), V(0.1, 0.16, 1.05)], () => 0.04, marco, 12));
    return g;
  },
  // Miércoles: sombrillita de trago
  mie() {
    const g = new THREE.Group();
    const geo = new THREE.ConeGeometry(0.82, 0.42, 12, 1, true).toNonIndexed();
    const colores = [0xff2fb3, 0xffe600, 0xffffff].map((c) => new THREE.Color(c));
    const color = [];
    const n = geo.attributes.position.count;
    for (let i = 0; i < n; i++) color.push(...colores[Math.floor(i / 6) % 3].toArray());
    geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geo.computeVertexNormals();
    const papel = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, flatShading: true });
    const copa = new THREE.Mesh(geo, papel);
    copa.position.y = 0.62;
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 10), plastico(0xf2c27a, { roughness: 0.7 }));
    palo.position.y = 0.35;
    const punta = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), plastico(0xff3300));
    punta.position.y = 0.88;
    g.add(copa, palo, punta);
    g.position.set(0.16, 0.86, 0.12);
    g.rotation.set(0.16, 0, -0.3);
    return g;
  },
  // Jueves (viernes chico): jockey de medio lado
  jue() {
    const g = new THREE.Group();
    const tela = plastico(0xffe600, { roughness: 0.75, clearcoat: 0 });
    const ala = plastico(0x3b0a8f, { roughness: 0.75, clearcoat: 0 });
    const copa = new THREE.Mesh(new THREE.SphereGeometry(0.86, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), tela);
    copa.scale.set(1, 0.78, 1);
    const visera = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 40, 1, false, -Math.PI / 2, Math.PI), ala);
    visera.scale.set(1.05, 1, 1.15);
    visera.position.set(0, 0.0, 0.5);
    visera.rotation.x = 0.5;
    const boton = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), ala);
    boton.position.y = 0.67;
    g.add(copa, visera, boton);
    g.position.y = 0.6;
    g.rotation.set(-0.2, 0.5, 0.1);
    return g;
  },
  // Viernes: audífonos de DJ
  vie() {
    const g = new THREE.Group();
    const negro = plastico(0x14042e, { roughness: 0.3 });
    const flash = plastico(0xffe600, { roughness: 0.3 });
    const arco = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.085, 18, 60, Math.PI), negro);
    arco.rotation.x = -0.12;
    g.add(arco);
    for (const lado of [-1, 1]) {
      const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.2, 36), negro);
      copa.rotation.z = Math.PI / 2;
      copa.position.set(lado * 1.17, -0.02, 0);
      const almohada = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.1, 16, 36), negro);
      almohada.rotation.y = Math.PI / 2;
      almohada.position.set(lado * 1.05, -0.02, 0);
      const luz = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 12, 36), flash);
      luz.rotation.y = Math.PI / 2;
      luz.position.set(lado * 1.28, -0.02, 0);
      g.add(copa, almohada, luz);
    }
    return g;
  },
  // Sábado: cabeza de bola disco
  sab() {
    const paso = 8;
    const datos = [];
    for (let lat = -84; lat <= 84; lat += paso) {
      const phi = THREE.MathUtils.degToRad(lat);
      const cuantos = Math.max(6, Math.round((Math.cos(phi) * 360) / paso));
      for (let i = 0; i < cuantos; i++) datos.push([phi, (i / cuantos) * Math.PI * 2]);
    }
    const espejo = new THREE.MeshStandardMaterial({ color: 0xf3e6ff, metalness: 1, roughness: 0.06 });
    const malla = new THREE.InstancedMesh(new THREE.BoxGeometry(0.128, 0.128, 0.03), espejo, datos.length);
    const o = new THREE.Object3D();
    datos.forEach(([phi, th], i) => {
      o.position.set(Math.cos(phi) * Math.sin(th) * 1.04, Math.sin(phi) * 0.98, Math.cos(phi) * Math.cos(th) * 0.98).multiplyScalar(1.01);
      o.lookAt(0, 0, 0);
      // cada espejito queda apenas chueco, si no la bola refleja como una esfera lisa
      o.rotation.x += (Math.random() - 0.5) * 0.12;
      o.rotation.y += (Math.random() - 0.5) * 0.12;
      o.updateMatrix();
      malla.setMatrixAt(i, o.matrix);
    });
    malla.name = 'espejos';
    return new THREE.Group().add(malla);
  },
  // Domingo de despecho: sombrero y una lágrima
  dom() {
    const g = new THREE.Group();
    const fieltro = plastico(0x1a0f24, { roughness: 0.85, clearcoat: 0, side: THREE.DoubleSide });
    const ala = new THREE.RingGeometry(0.5, 1.5, 72, 14);
    const pos = ala.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getY(i);
      const r = Math.hypot(x, z);
      const lado = Math.abs(x / r) ** 1.6;
      pos.setXYZ(i, x, 0.42 * lado * ((r - 0.5) / 1) ** 2 - 0.06 * (1 - lado) * (r - 0.5), z * 0.86);
    }
    ala.computeVertexNormals();
    const perfil = [[0.66, 0], [0.63, 0.25], [0.56, 0.52], [0.42, 0.66], [0.2, 0.62], [0, 0.56]].map(([x, y]) => new THREE.Vector2(x, y));
    const copa = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(perfil).getPoints(30), 48), fieltro);
    copa.scale.z = 0.88;
    const cinta = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 14, 60), plastico(0xffdd00, { metalness: 0.6, roughness: 0.3 }));
    cinta.rotation.x = Math.PI / 2;
    cinta.scale.y = 0.88;
    cinta.position.y = 0.06;
    const sombrero = new THREE.Group().add(new THREE.Mesh(ala, fieltro), copa, cinta);
    sombrero.position.y = 0.74;
    sombrero.rotation.x = -0.14;
    const agua = plastico(0x39c6ff, { roughness: 0.05, clearcoat: 1, emissive: 0x0a5a9a, emissiveIntensity: 0.5 });
    const lagrima = tubo([V(0, 0.16, 0), V(0, 0.05, 0), V(0, -0.02, 0)], (t) => 0.012 + 0.062 * t, agua, 16);
    lagrima.name = 'lagrima';
    g.add(sombrero, lagrima);
    return g;
  },
};

// Cejas y boca por ánimo, en coordenadas de la cara
const ANIMOS = {
  malo: { ceja: [[0.2, 0.2], [0.36, 0.27], [0.52, 0.42], [0.64, 0.44]], boca: [[-0.38, -0.34], [-0.2, -0.47], [0.05, -0.5], [0.28, -0.42], [0.42, -0.27]] },
  feliz: { ceja: [[0.2, 0.4], [0.35, 0.5], [0.5, 0.5], [0.62, 0.42]], boca: [[-0.42, -0.3], [-0.22, -0.47], [0, -0.53], [0.22, -0.47], [0.42, -0.3]] },
  sueno: { ceja: [[0.2, 0.36], [0.35, 0.38], [0.5, 0.35], [0.6, 0.28]], boca: [[-0.12, -0.42], [0, -0.45], [0.14, -0.42]] },
  pena: { ceja: [[0.2, 0.44], [0.34, 0.38], [0.48, 0.28], [0.6, 0.18]], boca: [[-0.34, -0.52], [-0.18, -0.42], [0, -0.39], [0.18, -0.42], [0.34, -0.52]] },
};
const ANIMO_DEL_DIA = { lun: 'sueno', mar: 'feliz', mie: 'feliz', jue: 'malo', vie: 'malo', sab: 'malo', dom: 'pena' };

export function crearDiablito(lienzo, { quieto = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const escena = new THREE.Scene();
  escena.environment = entorno(renderer);
  escena.environmentIntensity = 0.55;
  const camara = new THREE.PerspectiveCamera(24, 1, 0.1, 50);

  const clave = new THREE.DirectionalLight(0xfff0e0, 2.1);
  clave.position.set(-2, 4, 5);
  const contra = new THREE.DirectionalLight(0xff4fd0, 2.6);
  contra.position.set(4, 2, -3);
  escena.add(clave, contra, new THREE.HemisphereLight(0xd9b8ff, 0x5a18b8, 1.1));

  // --- cabeza
  const geo = new THREE.SphereGeometry(1, 96, 64).scale(1.04, 0.98, 0.98);
  const arriba = new THREE.Color(0xa845ff);
  const abajo = new THREE.Color(0x6a14d8);
  const colores = [];
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const t = THREE.MathUtils.smoothstep(geo.attributes.position.getY(i), -0.9, 0.9);
    colores.push(...abajo.clone().lerp(arriba, t).toArray());
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
  const piel = plastico(0xffffff, { vertexColors: true });
  const cuerno = plastico(0x8d2bf0);
  const tinta = plastico(NEGRO, { roughness: 0.16, clearcoat: 1 });

  const cabeza = new THREE.Group();
  const calva = new THREE.Mesh(geo, piel);
  cabeza.add(calva);
  for (const l of [-1, 1]) {
    cabeza.add(tubo([V(l * 0.6, 0.56, 0), V(l * 0.92, 0.82, 0), V(l * 1.16, 1.12, 0), V(l * 1.16, 1.42, 0), V(l * 1.02, 1.66, 0)],
      (t) => 0.31 * (1 - t) ** 0.72 + 0.012, cuerno, 50));
  }

  // --- cara
  const cara = new THREE.Group();
  const ojos = new THREE.Group();
  const globos = [-1, 1].map((l) => {
    const ojo = new THREE.Group();
    const globo = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 24), tinta);
    globo.scale.set(1, 1.38, 0.5);
    const brillo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    brillo.position.set(-0.035, 0.08, 0.062);
    ojo.add(globo, brillo);
    ojo.position.copy(enCara(l * 0.37, 0, -0.005));
    ojo.rotation.y = l * 0.38;
    ojos.add(ojo);
    return ojo;
  });
  const parpados = new THREE.Group();
  for (const l of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), cuerno);
    p.scale.set(1.02, 1.15, 0.62);
    p.position.copy(enCara(l * 0.37, 0.0, -0.02));
    p.rotation.set(0.25, l * 0.38, l * -0.08);
    parpados.add(p);
  }
  const gesto = new THREE.Group();
  cara.add(ojos, parpados, gesto);
  cabeza.add(cara);
  escena.add(cabeza);

  const ropa = {};
  let puesto = null;
  let diaActual = null;

  function vestir(id) {
    diaActual = id;
    if (puesto) puesto.visible = false;
    if (!ropa[id]) {
      ropa[id] = ACCESORIOS[id]();
      cabeza.add(ropa[id]);
    }
    puesto = ropa[id];
    puesto.visible = true;
    parpados.visible = id === 'lun';
    ojos.visible = id !== 'mar';
    cara.scale.setScalar(id === 'sab' ? 1.035 : 1);

    const animo = ANIMOS[ANIMO_DEL_DIA[id]];
    for (const hijo of [...gesto.children]) {
      hijo.traverse((o) => o.geometry?.dispose());
      gesto.remove(hijo);
    }
    for (const l of [-1, 1]) {
      gesto.add(tubo(animo.ceja.map(([x, y]) => enCara(l * x, y, 0.02)), (t) => 0.062 * (1 - t) + 0.016 + 0.03 * Math.sin(t * Math.PI), tinta, 30));
    }
    gesto.add(tubo(animo.boca.map(([x, y]) => enCara(x, y, 0.005)), () => 0.045, tinta, 40));
    gesto.children[0].visible = gesto.children[1].visible = id !== 'mar';
  }

  // --- animación
  const meta = { x: 0, y: 0 };
  const mira = { x: 0, y: 0 };
  let giro = 0;          // vuelta completa al cambiar de día
  let pendiente = null;
  let golpe = 0;         // aplastón al tocarlo
  let entrada = quieto ? 1 : 0;
  let parpadeo = 2;
  let corriendo = false;
  let previo = 0;

  function cuadro(ms) {
    const dt = Math.min(0.1, (ms - previo) / 1000 || 0.016);
    previo = ms;
    const t = ms / 1000;

    if (giro > 0) {
      giro = Math.max(0, giro - dt * 1.9);
      if (pendiente && giro < 0.5) { vestir(pendiente); pendiente = null; }
    }
    entrada += (1 - entrada) * (1 - Math.exp(-dt * 4));
    golpe *= Math.exp(-dt * 5);
    const suave = 1 - Math.exp(-dt * 6);
    mira.x += (meta.x - mira.x) * suave;
    mira.y += (meta.y - mira.y) * suave;

    const vuelta = 1 - giro;
    const e = giro > 0 ? vuelta * vuelta * (3 - 2 * vuelta) : 0;
    const animado = quieto ? 0 : 1;
    cabeza.rotation.set(mira.y * 0.3, mira.x * 0.55 + e * Math.PI * 2, Math.sin(t * 0.9) * 0.035 * animado);
    cabeza.position.y = -2.4 * (1 - entrada) + Math.sin(t * 1.7) * 0.025 * animado;
    const g = Math.sin(t * 26) * golpe * 0.14 + golpe * 0.08;
    cabeza.scale.set(1 + g, 1 - g, 1 + g);
    ojos.rotation.set(mira.y * 0.12, mira.x * 0.14, 0);

    parpadeo -= dt * animado;
    const cerrado = parpadeo < 0.12 && diaActual !== 'lun';
    globos.forEach((o) => { o.scale.y = cerrado ? 0.12 : 1; });
    if (parpadeo < 0) parpadeo = 2 + Math.random() * 3.5;

    const espejos = puesto?.getObjectByName('espejos');
    if (espejos) espejos.rotation.y = t * 0.35 * animado;
    const lagrima = puesto?.getObjectByName('lagrima');
    if (lagrima) {
      const c = quieto ? 0.35 : (t * 0.45) % 1;
      lagrima.position.copy(enCara(0.42 + c * 0.06, -0.2 - c * 0.42, 0.03));
      lagrima.scale.setScalar(Math.min(1, c * 6, (1 - c) * 6));
    }
    renderer.render(escena, camara);
    if (corriendo) requestAnimationFrame(cuadro);
  }

  const unCuadro = () => { if (!corriendo) requestAnimationFrame(cuadro); };

  function medir() {
    const { clientWidth: w, clientHeight: h } = lienzo;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    // Encuadre fijo en vertical: del sombrero hasta justo bajo la boca
    const alto = Math.max(2.8, 3.1 / camara.aspect);
    camara.position.set(0, alto / 2 - 0.82, alto / 2 / Math.tan(THREE.MathUtils.degToRad(12)));
    camara.lookAt(0, camara.position.y, 0);
    camara.updateProjectionMatrix();
    unCuadro();
  }
  new ResizeObserver(medir).observe(lienzo);

  let visible = true;
  const revisar = () => {
    const debe = visible && !document.hidden && !quieto;
    if (debe && !corriendo) { corriendo = true; requestAnimationFrame(cuadro); }
    corriendo = debe;
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; revisar(); }).observe(lienzo);
  document.addEventListener('visibilitychange', revisar);

  addEventListener('pointermove', (e) => {
    const c = lienzo.getBoundingClientRect();
    meta.x = THREE.MathUtils.clamp((e.clientX - c.left - c.width / 2) / (innerWidth / 2), -1, 1);
    meta.y = THREE.MathUtils.clamp((e.clientY - c.top - c.height * 0.6) / (innerHeight / 2), -1, 1);
  }, { passive: true });

  medir();
  return {
    dia(id) {
      if (id === diaActual && !pendiente) return;
      if (!diaActual || quieto || !corriendo) { vestir(id); unCuadro(); return; }
      pendiente = id;
      giro = 1;
    },
    molestar() { golpe = 1; unCuadro(); },
  };
}
