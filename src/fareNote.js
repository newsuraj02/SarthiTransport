// Owner 2026-12-08: the note shown on the customer's booking screens and at the top of the driver's incoming-load list.
// ONE text for both roles (the owner's words), so the two screens cannot drift. Display only: no fare, commission or booking field depends on it.
export const FARE_ESTIMATE_NOTE = {
  en: "Fare is estimated, you can settle the payment after booking the vehicle",
  hi: "किराया अनुमानित है, गाड़ी बुक करने के बाद आप भुगतान तय कर सकते हैं",
  mr: "भाडे अंदाजे आहे, गाडी बुक केल्यानंतर तुम्ही पेमेंट ठरवू शकता",
};
export const fareEstimateNote = (lang) => FARE_ESTIMATE_NOTE[lang] || FARE_ESTIMATE_NOTE.hi;
