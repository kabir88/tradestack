export interface CataloguePair {
  id: string;
  internalRef: string;
  sizeUs: number;
  conditionGrade: string;
  conditionScore: number;
  askingPrice: number;
  isAuthenticated: boolean;
  colorway: {
    id: string;
    name: string;
    officialSku: string;
    model: { name: string; brand: { name: string } };
  };
  photos: CataloguePhoto[];
}

export interface TenantSchema {
  item_name: string;
  item_name_plural: string;
  variant_name: string;
  has_authentication: boolean;
}

export interface CataloguePhoto {
  id: string;
  url: string;
  angle: string;
  isAuthPhoto: boolean;
  sortOrder: number;
}

export interface CataloguePairDetail extends CataloguePair {
  sizeUk: number | null;
  sizeEu: number | null;
  conditionNotes: string | null;
  boxIncluded: boolean;
  extraLaces: boolean;
  status: string;
}

export interface TenantPublic {
  id: string;
  name: string;
  slug: string;
  productSchema?: TenantSchema | null;
  /** Store country, currency, locale and timezone. Missing on older API responses. */
  settings?: { country: string; currency: string; locale: string; timezone: string } | null;
}

export interface CartItem {
  pairId: string;
  internalRef: string;
  name: string;
  sizeUs: number;
  askingPrice: number;
  photoUrl: string | null;
}
