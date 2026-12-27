// Bake cloth, boots and cuirass into the original pose before animating it.
// Coordinates use the same center line and 100-unit height as heroMotion.
const bodyArmor = (() => {
  const fits = { ...maleArmorFits, ...femaleArmorFits };
  const models = new Map();
  const material = (cloth, metal, size, dye = .9, plate = .94) => ({ cloth, metal, size, dye, plate });
  const styles = {
    brigandine:         material("#903e22", "#875139", 15, .12, .72),
    wardplate:          material("#2154a6", "#a8bfd4", 17, .73),
    "guardian-mail":    material("#10704d", "#72a76b", 20),
    "snowguard-coat":   material("#395f89", "#9eb5cf", 17, .67),
    oathplate:          material("#173ab4", "#4684de", 19),
    "white-siege-mail": material("#b3d6ff", "#daeaff", 21),
    "avalanche-mantle": material("#d9e4f2", "#3d76c7", 22),
    "caravan-scale":    material("#9f2b18", "#ba692a", 17, .74),
    "mirage-wrap":      material("#009d9e", "#daa03a", 18),
    "pilgrim-carapace": material("#c54916", "#eda13b", 21),
    "juggernaut-shell": material("#9a092b", "#522839", 22),
    "vellum-ward":      material("#c4a281", "#924c96", 17, .77),
    "cataloguer-mantle":material("#9952c6", "#b19fcf", 19),
    "midnight-binding": material("#15238e", "#d8902a", 20),
    "censored-plate":   material("#4c134c", "#ad327d", 21),
    "unwritten-regalia":material("#7f21b1", "#ffc439", 23, 1, 1),
  };

  function trace(ctx, points) {
    // Give overlapping pieces the same winding so a fold shared by two
    // panels receives the dye once, without cutting a hole in the garment.
    let area = 0;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      area += points[j] * points[i + 1] - points[i] * points[j + 1];
    }
    const start = area < 0 ? points.length - 2 : 0;
    const step = area < 0 ? -2 : 2;
    ctx.moveTo(points[start], points[start + 1]);
    for (let i = start + step; i >= 0 && i < points.length; i += step) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
  }

  // Color retains the folds and shading of each outfit. Soft light and the
  // highlight pass separate bright enamel, steel and worn dark leather.
  function dye(ctx, polygons, color, strength, shine) {
    if (!polygons?.length) return;
    ctx.save();
    ctx.beginPath();
    for (const polygon of polygons) trace(ctx, polygon);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.globalCompositeOperation = "color";
    ctx.globalAlpha = strength;
    ctx.fillRect(-60, 0, 120, 100);
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = strength * .86;
    ctx.fillRect(-60, 0, 120, 100);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = strength * shine;
    ctx.fillRect(-60, 0, 120, 100);
    ctx.restore();
  }

  function bounds(points) {
    const xs = points.filter((_, i) => i % 2 === 0);
    const ys = points.filter((_, i) => i % 2 === 1);
    const l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    return [(l + r) / 2, (t + b) / 2, (r - l) * 1.08, (b - t) * 1.08, 0];
  }

  function breastplate(ctx, image, fit, tile, style) {
    const [x, y, width, height, angle = 0] = fit.torso || bounds(fit.chest);
    ctx.save();
    ctx.beginPath();
    trace(ctx, fit.chest);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(angle * Math.PI / 180);
    const w = image.naturalWidth / 4, h = image.naturalHeight / 4;
    ctx.globalAlpha = style.plate;
    ctx.drawImage(image, w * tile.column, h * tile.row, w, h, -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  function bake(layout, fit, sheet, tile, style) {
    const { image } = layout;
    const frame = layout.frame || [0, 0, image.naturalWidth, image.naturalHeight];
    const canvas = document.createElement("canvas");
    canvas.height = Math.min(760, frame[3]);
    canvas.width = Math.round(canvas.height * frame[2] / frame[3]);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const base = () => ctx.drawImage(image, ...frame, 0, 0, canvas.width, canvas.height);
    base();
    ctx.save();
    ctx.translate(canvas.width / 2, 0);
    ctx.scale(canvas.height / 100, canvas.height / 100);
    // Each exclusion cuts its own hole even where a braid and a prop overlap.
    for (const hole of fit.exclude || []) {
      ctx.beginPath();
      ctx.rect(-60, 0, 120, 100);
      trace(ctx, hole);
      ctx.clip("evenodd");
    }
    dye(ctx, fit.cloth, style.cloth, style.dye * .92, .06);
    dye(ctx, fit.trim, style.metal, style.dye * .76, .065);
    dye(ctx, [fit.chest], style.metal, .88, .05);
    breastplate(ctx, sheet, fit, tile, style);
    ctx.restore();
    // Color blend modes fill transparent pixels too. Reapply the source
    // silhouette without reading back canvas pixels, including on file URLs.
    ctx.globalCompositeOperation = "destination-in";
    base();
    return canvas;
  }

  function sheetKey(key) {
    return femaleArmorFits[key] ? "cuirass:female" : "cuirass:male";
  }

  function dress(layout, item) {
    const id = item?.id ?? "brigandine";
    const fit = fits[layout.key], style = styles[id];
    if (!fit || !style || !document.createElement) return layout;
    const armorKey = layout.key + ":" + id;
    let image = models.get(armorKey);
    if (!image) {
      const sheet = getReadyRasterAsset(combatantAssets, sheetKey(layout.key));
      if (!sheet) return layout;
      image = bake(layout, fit, sheet.image, heroArt.tiles.get(id), style);
      // Bound memory even if every armor is inspected on every hero.
      if (models.size >= 8) models.delete(models.keys().next().value);
      models.set(armorKey, image);
    }
    return { ...layout, armorKey, image, frame: [0, 0, image.width, image.height] };
  }

  const gems = {
    savage: "#ff2842", stalwart: "#337bff", keen: "#22f477", sage: "#c264ff",
    balanced: "#fff6dd", runed: "#15ebfc", warden: "#ffca1c", duelist: "#ff7322",
  };

  // The same armor can drop with different bonuses. Set one stone per
  // affix after the torso and blade caches, in the moving shoulder frame.
  function inlays(ctx, layout, armor, x, y, size) {
    const affixes = armor?.affixIds;
    if (!affixes?.length) return;
    const unit = layout.height / 100;
    ctx.save();
    ctx.translate(layout.x + layout.width / 2 + x * unit, layout.y + y * unit);
    const scale = unit * size / 120;
    ctx.scale(scale, scale);
    ctx.rotate(-.18);
    ctx.translate(-9 * (affixes.length - 1), 0);
    for (const id of affixes) {
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#2c1015";
      ctx.stroke();
      ctx.fillStyle = gems[id] || "#fff";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#ffe19d";
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillRect(-3, -4, 3, 3);
      ctx.translate(18, 0);
    }
    ctx.restore();
  }

  return { styles, fits, dress, sheetKey, inlays };
})();
