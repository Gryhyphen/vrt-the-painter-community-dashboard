import lunr from "lunr";
import PigmentData from "../../../assets/pigmentCombos/data/enriched/enrichedPigments.json";
import LandmarkData from "../../../assets/worldData/landmarksGeo.json";
import BackgroundData from "../../../assets/worldData/mapimages/backgroundGeo.json";

const knowledge = (() => {
  function symmetrical(x: (typeof PigmentData)[number]) {
    return [x, { ...x, pigment1: x.pigment2, pigment2: x.pigment1 }];
  }

  const symmetricalKnownCombos = PigmentData.flatMap(symmetrical);

  const allPigments = Array.from(
    new Set(symmetricalKnownCombos.map((combo) => combo.pigment1)),
  );

  const joinedLandmarks = allPigments.map((pigment) => {
    function normalizePigmentNameForLookup(name: string): string {
      if (name === "A Flame of Burnt Brandy") return "Flame of Burnt Brandy";
      if (name === "Sky Captain's Spruce") return "Sky Captains Spruce";
      return name;
    }
    const normalized = normalizePigmentNameForLookup(pigment);
    return LandmarkData.features
      .filter((feature) =>
        feature.properties.name.match(new RegExp(normalized, "i")),
      )
      .map((feature) => ({ pigment, ...feature }))[0];
  });

  const joinedRegions = joinedLandmarks.map((pigmentWithLandmark) => {
    const zone = pigmentWithLandmark?.properties?.zone;
    const region = BackgroundData.features.find((x) => x.id === zone)
      ?.properties.region;
    return { ...pigmentWithLandmark, region };
  });

  return joinedRegions.map((x) => ({
    pigment: x.pigment,
    region: x.region,
    knownCombinationResults: symmetricalKnownCombos
      .filter((y) => x.pigment === y.pigment1)
      .map((x) => x.result),
  }));
})();

class SearchService {
  private comboSearchIndex: lunr.Index;

  constructor() {
    this.comboSearchIndex = lunr(function () {
      this.ref("id");
      this.field("pigment", { boost: 2.5 });
      this.field("region");
      this.field("knownCombinations");

      knowledge.forEach((entry, i) => {
        this.add({
          id: i.toString(),
          pigment: entry.pigment,
          region: entry.region,
          knownCombinations: entry.knownCombinationResults.join(" ").toLowerCase(),
        });
      });
    });
  }

  search(searchText: string) {
    const results = this.comboSearchIndex.search(`${searchText}~2 ${searchText}*`);
    return results.map(result => knowledge[parseInt(result.ref)]);
  }
}

export default new SearchService();


// Example usage
// <AsyncSelect cacheOptions loadOptions={(inputValue, callback) => {
//   console.log(inputValue);
//   const results = SearchService.search(inputValue);
//   console.log(results);
//   callback(results.map(x=> ({value: x.pigment, label: x.pigment})));
// }}/>
