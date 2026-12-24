// ONE way to print a weight number (owner 2026-12-23: "Weights need to be in this format through the app and website: 1,700kg not 1700kg, as it clears the weight much more efficiently").
// Thousands get a comma (1,700 / 10,000 / 32,000); 4-digit-or-longer whole numbers only -- 500 and 750 stay as they are. Pure and dependency-free so the app, the website build and the checks all use the same code.
// The category TABLE (500 / 750 / 1000 ...) is data and stays plain numbers; only what a person READS goes through this.
export function formatKgNumber(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n == null ? "" : n);
  const [whole, frac] = String(v).split("."); // a wrong entry such as 1.7 must still read 1.7 (never rounded to 2): the comma goes on the whole part only
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac ? "." + frac : "");
}
