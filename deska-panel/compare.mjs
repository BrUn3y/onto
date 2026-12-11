function lowestOffers(sorted) {
  return sorted.length ? sorted.filter(({ totalMxn }) => totalMxn === sorted[0].totalMxn) : [];
}

export function compareQuotes(quotes, requiresCfe) {
  const sorted = quotes.map((quote) => ({ ...quote, meetsRequirement: !requiresCfe || quote.includesCfe }))
    .sort((a, b) => a.totalMxn - b.totalMxn || a.id.localeCompare(b.id, 'en'));
  return {
    sorted,
    lowestOverall: lowestOffers(sorted),
    lowestEligible: lowestOffers(sorted.filter(({ meetsRequirement }) => meetsRequirement)),
  };
}
