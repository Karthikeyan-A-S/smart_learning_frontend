import { makePart, type Circuit } from "./circuit";
import { deviceNames, isJfet, isMos, isScr, type DeviceKind } from "./semiconductors";

export function labName(k: DeviceKind) {
  if (isJfet(k)) return deviceNames[k]+" gate bias";
  if (isMos(k)) return k + " switching";
  if (isScr(k))
    return (
      (k === "SCR" ? "SCR" : "Sensitive-gate SCR") + " triggered rectifier"
    );
  if (k === "Zener") return "Zener voltage limiter";
  if (k === "LED") return "Red LED pulse drive";
  return deviceNames[k] + " rectifier";
}
export function waveformGuide(k: DeviceKind) {
  if(isJfet(k))return "A JFET conducts at zero gate bias. Reverse bias on the gate narrows the channel and reduces drain current.";
  if(k==="UJT")return "This simplified UJT uses a resistive base divider and a switched low-resistance path during emitter injection.";
  if(k==="OpAmp")return "The ideal amplifier multiplies the differential input by its gain, without supply limits or saturation.";
  if(["L","I","Switch","Rheostat"].includes(k))return "Select a component to change its setting, then compare voltage and current traces.";
  if (isMos(k))
    return "In the switching example, Vin drives the gate. Compare the drain voltage and drain current as the gate switches. The drain approaches the source voltage while the channel conducts.";
  if (isScr(k))
    return "In the triggered rectifier, Vin is the short gate-drive pulse. Anode current continues after the gate pulse ends, then falls to zero as the sinusoidal supply reverses. Compare the two SCR examples to see the effect of a weaker gate drive.";
  if (k === "Zener")
    return "Compare the sine input with the cathode voltage. Reverse breakdown limits the positive peak near the selected Zener voltage. Negative anode current indicates reverse conduction.";
  if (k === "LED")
    return "Compare the square input, LED anode voltage and forward current. The resistor limits the current during each light-emitting pulse.";
  return "Compare the sinusoidal input with the load voltage. Current flows on the positive half-cycle. The Schottky model has a smaller forward drop than the silicon model.";
}
export function deviceLab(k: DeviceKind): Circuit {
  const transistor = isMos(k)||isJfet(k),
    controlled = transistor || isScr(k);
  const polarity = k === "PMOS" || k==="PJFET" ? -1 : 1;
  const dev = makePart(k, 1, controlled ? 335 : 400, 145),
    id = dev.id;
  const ground = makePart("G", 1, controlled ? 349 : 400, 245);
  const input = {
    ...makePart("V", 1, 125, 150),
    drive: isScr(k)
      ? ("trigger" as const)
      : transistor || k === "LED"
        ? ("square" as const)
        : ("sine" as const),
    frequency: 100,
    value: polarity * (isJfet(k)?-3:k === "Zener" ? 9 : 5),
  };
  const r = { ...makePart("R", 1, 270, 65), value: isScr(k) ? 220 : 1000 };
  const c: Circuit = {
    version: 1,
    name: labName(k),
    parts: [input, r, dev, ground],
    duration: 0.02,
    wires: [["V1.b", "G1.a"]],
    probe: "",
    currents: [id],
  };
  if (controlled) {
    const supply = {
      ...makePart("V", 2, 535, 150),
      bias: isScr(k) ? 0 : polarity * 5,
      value: isScr(k) ? 8 : 0,
      drive: isScr(k) ? ("sine" as const) : ("step" as const),
      frequency: 100,
    };
    r.x = 435;
    c.parts.push(supply);
    const high = id + (transistor ? ".d" : ".a"),
      low = id + (transistor ? ".s" : ".k");
    c.wires.push(
      ["V2.b", "G1.a"],
      ["V2.a", "R1.b"],
      ["R1.a", high],
      [low, "G1.a"],
    );
    if (isScr(k)) {
      c.parts.push({
        ...makePart("R", 2, 220, 145),
        value: k === "SensitiveSCR" ? 15000 : 470,
      });
      c.wires.push(["V1.a", "R2.a"], ["R2.b", id + ".g"]);
    } else c.wires.push(["V1.a", id + ".g"]);
    c.probe = high;
  } else if (k === "Zener" || k === "LED") {
    const reverse = k === "Zener",
      node = id + (reverse ? ".k" : ".a");
    if (reverse) dev.rotation = 180;
    c.wires.push(
      ["V1.a", "R1.a"],
      ["R1.b", node],
      [id + (reverse ? ".a" : ".k"), "G1.a"],
    );
    c.probe = node;
  } else {
    dev.x = 270;
    dev.y = 65;
    dev.rotation = 270;
    r.x = 400;
    r.y = 150;
    r.rotation = 90;
    c.wires.push(["V1.a", id + ".a"], [id + ".k", "R1.a"], ["R1.b", "G1.a"]);
    c.probe = "R1.a";
  }
  return c;
}
