import { render, screen } from "@testing-library/react";
import { makeProperty } from "@/test/fixtures";
import { PropertyCard } from "../PropertyCard";

it("shows price, address, facts, status and links to the listing", () => {
  render(<PropertyCard property={makeProperty({ id: 7, price: 1234000, status: "under_offer", bedrooms: 4, land_area_sqm: 1200 })} />);

  expect(screen.getByText("$1,234,000")).toBeInTheDocument();
  expect(screen.getByText("Under offer")).toBeInTheDocument();
  expect(screen.getByText(/4 bed · 2 bath · 1 car · 1,200 m²/)).toBeInTheDocument();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/properties/7");
});

it("leaves out facts that don't apply, like bedrooms on land", () => {
  render(<PropertyCard property={makeProperty({ property_type: "land", bedrooms: null, bathrooms: null, car_spaces: null, land_area_sqm: 600 })} />);
  expect(screen.getByText("600 m²")).toBeInTheDocument();
  expect(screen.queryByText(/bed/)).not.toBeInTheDocument();
});

it("shows distance on location searches", () => {
  render(<PropertyCard property={makeProperty({ distance_km: 1.4 })} />);
  expect(screen.getByText("1.4 km away")).toBeInTheDocument();
});
