// Owner 2026-12-08: the note shown on the customer's booking screens and at the top of the driver's incoming-load list.
// ONE text for both roles (the owner's words), so the two screens cannot drift. Display only: no fare, commission or booking field depends on it.
export const FARE_ESTIMATE_NOTE = {
  en: "Fare is estimated, you can settle the payment after booking the vehicle",
  hi: "किराया अनुमानित है, गाड़ी बुक करने के बाद आप ड्राइवर से भाड़ा तय कर सकते हैं", // the owner's own Hindi wording (2026-12-08)
  mr: "भाडे अंदाजे आहे, गाडी बुक केल्यानंतर तुम्ही ड्रायव्हरशी भाडे ठरवू शकता", // same meaning as the Hindi line
};
export const fareEstimateNote = (lang) => FARE_ESTIMATE_NOTE[lang] || FARE_ESTIMATE_NOTE.hi;

// Owner 2026-12-15: the one-line "what to expect" shown ABOVE the Pickup box on the customer's first booking step while bidding is on (bidding = every new booking).
export const BID_FLOW_NOTE = {
  en: "Post your load, drivers will quote their fare, then book a vehicle from the list.",
  hi: "लोड पोस्ट करें, ड्राइवर भाड़ा कोट करेंगे, लिस्ट देखकर गाड़ी बुक करें।", // the owner's own wording (2026-12-15)
  mr: "लोड पोस्ट करा, ड्रायव्हर भाडे कोट करतील, यादी पाहून गाडी बुक करा.",
};
export const bidFlowNote = (lang) => BID_FLOW_NOTE[lang] || BID_FLOW_NOTE.hi;
