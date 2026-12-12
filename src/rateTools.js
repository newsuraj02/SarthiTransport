// RATE TOOLS IN THE BACKGROUND (owner 2026-12-13: "keep the Admin Rate Calculator, Saved Rates, Diesel Rate and the driver's Set Fare in the background, and they must not affect
// the fare price until I ask you to bring them back ... background the buttons too").
// ONE switch. While it is false:
//   - the Admin Rate Calculator, the OLD Saved Routes list, the Diesel +/- control and the Market rate change card are not shown (Admin -> the old "Rates & Diesel" tab),
//   - the driver's "Set Fare" pill / form is not shown,
//   - NO fare is adjusted by them: saved rates (adminRouteFares, incl. the old automatic ones), the market % and the live diesel price are ignored by the fare engine,
//     so every fare is the plain base formula at the diesel baseline (calculateFare with no market %, no diesel delta, no saved route),
//   - their data (adminRouteFares, routeFares, settings marketAdjustPct / dieselPricePerLitre / ratesMarketBase / ratesDieselBase) is NOT deleted, just not read.
// To bring them back: set it to true and deploy hosting. Nothing else has to change.
export const RATE_TOOLS_ACTIVE = false;
