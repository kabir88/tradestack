export type PairStatus = 'AVAILABLE' | 'RESERVED' | 'CONSIGNED' | 'SOLD' | 'RETURNED';

export type PhotoAngle =
  | 'BOX_LABEL'
  | 'TONGUE_TAG'
  | 'OUTSOLE'
  | 'MIDSOLE_PROFILE'
  | 'TOE_BOX'
  | 'HEEL'
  | 'LACE_TAG'
  | 'UV_INSOLE'
  | 'OVERVIEW_LEFT'
  | 'OVERVIEW_RIGHT'
  | 'DETAIL';

export type SourceType =
  | 'IMPORTER'
  | 'OVERSEAS_CONTACT'
  | 'LOCAL_RESELLER'
  | 'AUCTION_LOT'
  | 'DIRECT_BRAND'
  | 'OTHER';

export type ColorwayCategory =
  | 'GENERAL_RELEASE'
  | 'LIMITED_RELEASE'
  | 'COLLABORATION'
  | 'RETRO';

export interface Photo {
  id: string;
  pairId: string;
  angle: PhotoAngle;
  url: string;
  thumbnailUrl: string | null;
  isAuthPhoto: boolean;
  sortOrder: number;
  uploadedAt: string;
}

export interface Colorway {
  id: string;
  modelId: string;
  name: string;
  officialSku: string;
  releaseYear: string;
  category: ColorwayCategory;
  isActive: boolean;
}

export interface PairSummary {
  id: string;
  tenantId: string;
  internalRef: string;
  colorway: Colorway;
  sizeUs: number;
  conditionGrade: string;
  conditionScore: number;
  status: PairStatus;
  askingPrice: number;
  daysHeld: number;
  coverPhoto: Photo | null;
}

export interface PairDetail extends PairSummary {
  sizeUk: number | null;
  sizeEu: number | null;
  boxIncluded: boolean;
  extraLaces: boolean;
  conditionNotes: string | null;
  costPrice: number;
  isAuthenticated: boolean;
  acquiredAt: string;
  photos: Photo[];
  createdAt: string;
  updatedAt: string;
}
