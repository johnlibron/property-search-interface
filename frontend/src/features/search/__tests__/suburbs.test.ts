import { filterSuburbs } from "../suburbs";

const suburbs = [
  { name: "Chatswood", state: "NSW", postcode: "2067" },
  { name: "Box Hill", state: "VIC", postcode: "3128" },
  { name: "Box Hill", state: "NSW", postcode: "2765" },
  { name: "Richmond", state: "VIC", postcode: "3121" },
  { name: "Perth", state: "WA", postcode: "6000" },
];
const names = (text: string) => filterSuburbs(suburbs, text).map((s) => `${s.name} ${s.state}`);

describe("filterSuburbs", () => {
  it("matches part of a name, or the start of a postcode", () => {
    expect(names("hill")).toEqual(["Box Hill VIC", "Box Hill NSW"]);
    expect(names("312")).toEqual(["Box Hill VIC", "Richmond VIC"]);
  });

  it("matches a state by its code, part of its code or its full name", () => {
    expect(names("nsw")).toEqual(["Chatswood NSW", "Box Hill NSW"]);
    expect(names("ns")).toEqual(["Chatswood NSW", "Box Hill NSW"]);
    expect(names("New South Wales")).toEqual(["Chatswood NSW", "Box Hill NSW"]);
    expect(names("western")).toEqual(["Perth WA"]);
  });

  it("needs every word to match, so a suburb and its state narrow it down", () => {
    expect(names("box hill vic")).toEqual(["Box Hill VIC"]);
    expect(names("Box Hill, NSW")).toEqual(["Box Hill NSW"]);
    expect(names("vic 3121")).toEqual(["Richmond VIC"]);
    expect(names("chatswood vic")).toEqual([]);
  });

  it("lists everything for empty text", () => {
    expect(filterSuburbs(suburbs, "  ")).toHaveLength(5);
  });
});
