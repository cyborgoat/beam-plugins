// Bounded arithmetic grammar. Never evaluate launcher input as JavaScript.
export function evaluate(text: string, explicit: boolean): string | undefined {
  if (text.length > 256) throw Error("Expression too long");
  if (!explicit) {
    if (/[^0-9.+*/() \t-]/.test(text)) return;
    for (const sep of ["/", "-"]) {
      const parts = text.split(sep);
      if (parts.length === 3 && parts.every(n => /^\d+$/.test(n)) &&
        (parts[0].length === 4 || parts[2].length === 4 || parts.every(n => n.length === 2))) return;
    }
  }
  let binary = false;
  let rest = text;
  function expression(min: number): number {
    rest = rest.trimStart();
    const first = rest.charAt(0);
    let value: number;
    if (first === "(") {
      rest = rest.slice(1);
      value = expression(0);
      if (!rest.startsWith(")")) throw Error("Missing closing parenthesis");
      rest = rest.slice(1);
    } else if (first === "+" || first === "-") {
      rest = rest.slice(1);
      value = (first === "-" ? -1 : 1) * expression(3);
    } else {
      const number = rest.match(/^[\d.]+/)?.[0];
      if (!number || Number.isNaN(Number(number))) throw Error("Expected a number");
      value = Number(number);
      rest = rest.slice(number.length);
    }
    for (;;) {
      if (!Number.isFinite(value)) throw Error("Number out of range");
      rest = rest.trimStart();
      const op = rest.charAt(0);
      const precedence = op === "+" || op === "-" ? 1 : op === "*" || op === "/" ? 2 : -1;
      if (precedence < min) return value;
      binary = true;
      rest = rest.slice(1);
      const rhs = expression(precedence + 1);
      if (op === "/" && rhs === 0) throw Error("Cannot divide by zero");
      value = op === "+" ? value + rhs : op === "-" ? value - rhs : op === "*" ? value * rhs : value / rhs;
    }
  }
  try {
    const value = Number(expression(0).toPrecision(15));
    if (rest) throw Error("Incomplete expression");
    if (!Number.isFinite(value)) throw Error("Number out of range");
    if (explicit || binary) return decimal(value);
  } catch (error) {
    if (explicit) throw error;
  }
}

function decimal(value: number) {
  const [mantissa, power] = String(Math.abs(value)).split("e");
  if (!power) return String(value);
  const digits = mantissa.replace(".", "");
  const point = 1 + Number(power);
  return (value < 0 ? "-" : "") + (point <= 0 ? "0." + "0".repeat(-point) + digits :
    point >= digits.length ? digits.padEnd(point, "0") : digits.slice(0, point) + "." + digits.slice(point));
}

export function format(raw: string, prefs: Record<string, string>) {
  const fixed = prefs.precision === "Fixed";
  const digits = Math.min(12, Math.max(0, Number(prefs.digits ?? 2)));
  let value = fixed && Math.abs(Number(raw)) < 1e21 ? Number(raw).toFixed(digits) : raw;
  if (fixed && prefs.trim === "true" && value.includes(".")) value = value.replace(/0+$/, "").replace(/\.$/, "");
  if (Number(value) === 0) value = value.replace(/^-/, "");
  const [whole, fraction] = value.split(".");
  const comma = prefs.separator === "Comma";
  return (prefs.group === "true" ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, comma ? "." : ",") : whole)
    + (fraction ? (comma ? "," : ".") + fraction : "");
}
