export interface SchemaAttribute {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select';
  options?: string[];
  required: boolean;
}

export interface SchemaConditionGrade {
  value: string;
  label: string;
  desc: string;
  score: number;
}

export interface SchemaPhotoAngle {
  key: string;
  label: string;
  required: boolean;
}

export interface ProductSchema {
  item_name: string;
  item_name_plural: string;
  variant_name: string;
  variant_name_plural: string;
  has_authentication: boolean;
  attributes: SchemaAttribute[];
  condition_grades: SchemaConditionGrade[];
  photo_angles: SchemaPhotoAngle[];
}

// ─── Presets ────────────────────────────────────────────────────────────────

export const SCHEMA_PRESETS: Record<string, ProductSchema> = {
  sneakers: {
    item_name: 'Pair',
    item_name_plural: 'Pairs',
    variant_name: 'Colorway',
    variant_name_plural: 'Colorways',
    has_authentication: true,
    attributes: [
      { key: 'brand', label: 'Brand', type: 'text', required: true },
      { key: 'model', label: 'Model', type: 'text', required: true },
      { key: 'size_us', label: 'Size (US)', type: 'number', required: true },
    ],
    condition_grades: [
      { value: 'DS',   label: 'DS',   desc: 'Deadstock — unworn, original box',     score: 100 },
      { value: 'VNDS', label: 'VNDS', desc: 'Near deadstock — tried on only',        score: 95 },
      { value: '9/10', label: '9/10', desc: 'Excellent — minimal wear',              score: 90 },
      { value: '8/10', label: '8/10', desc: 'Very good — light creasing',            score: 80 },
      { value: '7/10', label: '7/10', desc: 'Good — visible wear, no damage',        score: 70 },
    ],
    photo_angles: [
      { key: 'overview_left',   label: 'Left side',      required: true  },
      { key: 'overview_right',  label: 'Right side',     required: true  },
      { key: 'toe_box',         label: 'Toe box',        required: false },
      { key: 'heel',            label: 'Heel',           required: false },
      { key: 'outsole',         label: 'Outsole',        required: false },
      { key: 'tongue_tag',      label: 'Tongue tag',     required: false },
      { key: 'box_label',       label: 'Box label',      required: false },
      { key: 'uv_insole',       label: 'UV insole',      required: false },
    ],
  },

  handbags: {
    item_name: 'Bag',
    item_name_plural: 'Bags',
    variant_name: 'Style',
    variant_name_plural: 'Styles',
    has_authentication: true,
    attributes: [
      { key: 'brand',    label: 'Brand',    type: 'text',   required: true },
      { key: 'model',    label: 'Model',    type: 'text',   required: true },
      { key: 'material', label: 'Material', type: 'select', options: ['Leather', 'Canvas', 'Suede', 'Nylon', 'Other'], required: false },
      { key: 'color',    label: 'Color',    type: 'text',   required: false },
    ],
    condition_grades: [
      { value: 'New',          label: 'New',         desc: 'Unused with tags',               score: 100 },
      { value: 'Excellent',    label: 'Excellent',   desc: 'Like new, no visible wear',       score: 90 },
      { value: 'Very Good',    label: 'Very Good',   desc: 'Minor signs of use',              score: 80 },
      { value: 'Good',         label: 'Good',        desc: 'Visible wear, fully functional',  score: 70 },
      { value: 'Fair',         label: 'Fair',        desc: 'Heavy wear, priced accordingly',  score: 50 },
    ],
    photo_angles: [
      { key: 'front',       label: 'Front',         required: true  },
      { key: 'back',        label: 'Back',          required: true  },
      { key: 'interior',    label: 'Interior',      required: false },
      { key: 'hardware',    label: 'Hardware',      required: false },
      { key: 'serial_tag',  label: 'Serial/tag',    required: false },
      { key: 'dust_bag',    label: 'Dust bag',      required: false },
    ],
  },

  watches: {
    item_name: 'Watch',
    item_name_plural: 'Watches',
    variant_name: 'Reference',
    variant_name_plural: 'References',
    has_authentication: true,
    attributes: [
      { key: 'brand',       label: 'Brand',         type: 'text',   required: true },
      { key: 'model',       label: 'Model',         type: 'text',   required: true },
      { key: 'reference',   label: 'Reference No.', type: 'text',   required: false },
      { key: 'year',        label: 'Year',          type: 'number', required: false },
      { key: 'movement',    label: 'Movement',      type: 'select', options: ['Automatic', 'Manual', 'Quartz', 'Solar'], required: false },
    ],
    condition_grades: [
      { value: 'Mint',         label: 'Mint',      desc: 'Unworn or near-unworn',         score: 100 },
      { value: 'Excellent',    label: 'Excellent', desc: 'Minimal signs of wear',          score: 90 },
      { value: 'Very Good',    label: 'Very Good', desc: 'Light scratches on bracelet',    score: 80 },
      { value: 'Good',         label: 'Good',      desc: 'Visible wear, fully serviced',   score: 70 },
    ],
    photo_angles: [
      { key: 'dial',         label: 'Dial (12 o\'clock)',  required: true  },
      { key: 'side',         label: 'Case side',           required: true  },
      { key: 'caseback',     label: 'Case back',           required: false },
      { key: 'bracelet',     label: 'Bracelet/strap',      required: false },
      { key: 'box_papers',   label: 'Box & papers',        required: false },
    ],
  },

  streetwear: {
    item_name: 'Piece',
    item_name_plural: 'Pieces',
    variant_name: 'Colourway',
    variant_name_plural: 'Colourways',
    has_authentication: false,
    attributes: [
      { key: 'brand',    label: 'Brand',    type: 'text',   required: true },
      { key: 'name',     label: 'Name',     type: 'text',   required: true },
      { key: 'category', label: 'Category', type: 'select', options: ['Hoodie', 'T-Shirt', 'Jacket', 'Pants', 'Cap', 'Accessories', 'Other'], required: false },
      { key: 'size',     label: 'Size',     type: 'select', options: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'], required: true },
    ],
    condition_grades: [
      { value: 'DS',   label: 'DS',   desc: 'Deadstock — unworn with tags',   score: 100 },
      { value: 'VNDS', label: 'VNDS', desc: 'Worn once or twice',             score: 90 },
      { value: '9/10', label: '9/10', desc: 'Excellent — barely worn',        score: 90 },
      { value: '8/10', label: '8/10', desc: 'Very good — light wash fade',    score: 80 },
      { value: '7/10', label: '7/10', desc: 'Good — visible but clean',       score: 70 },
    ],
    photo_angles: [
      { key: 'front',     label: 'Front',       required: true  },
      { key: 'back',      label: 'Back',        required: true  },
      { key: 'tag',       label: 'Tag/label',   required: false },
      { key: 'detail',    label: 'Detail shot', required: false },
    ],
  },

  electronics: {
    item_name: 'Item',
    item_name_plural: 'Items',
    variant_name: 'Model',
    variant_name_plural: 'Models',
    has_authentication: false,
    attributes: [
      { key: 'brand',    label: 'Brand',         type: 'text',   required: true },
      { key: 'model',    label: 'Model',         type: 'text',   required: true },
      { key: 'storage',  label: 'Storage',       type: 'text',   required: false },
      { key: 'color',    label: 'Color',         type: 'text',   required: false },
      { key: 'imei',     label: 'IMEI / Serial', type: 'text',   required: false },
    ],
    condition_grades: [
      { value: 'New Sealed',   label: 'New Sealed',  desc: 'Factory sealed',                  score: 100 },
      { value: 'Like New',     label: 'Like New',    desc: 'Opened but unused',               score: 95 },
      { value: 'Excellent',    label: 'Excellent',   desc: 'No scratches, fully functional',  score: 85 },
      { value: 'Good',         label: 'Good',        desc: 'Minor scuffs, works perfectly',   score: 75 },
      { value: 'Fair',         label: 'Fair',        desc: 'Visible wear, may need repair',   score: 55 },
    ],
    photo_angles: [
      { key: 'front',    label: 'Front / screen', required: true  },
      { key: 'back',     label: 'Back',           required: true  },
      { key: 'ports',    label: 'Ports / buttons',required: false },
      { key: 'box',      label: 'Box',            required: false },
    ],
  },

  jewelry: {
    item_name: 'Piece',
    item_name_plural: 'Pieces',
    variant_name: 'Design',
    variant_name_plural: 'Designs',
    has_authentication: true,
    attributes: [
      { key: 'brand',    label: 'Brand',    type: 'text',   required: false },
      { key: 'type',     label: 'Type',     type: 'select', options: ['Ring', 'Necklace', 'Bracelet', 'Earrings', 'Watch', 'Pendant', 'Other'], required: true },
      { key: 'material', label: 'Material', type: 'select', options: ['Gold', 'Silver', 'Platinum', 'Rose Gold', 'Other'], required: false },
      { key: 'weight_g', label: 'Weight (g)', type: 'number', required: false },
    ],
    condition_grades: [
      { value: 'New',       label: 'New',       desc: 'Unworn with certificate',       score: 100 },
      { value: 'Excellent', label: 'Excellent', desc: 'No visible wear',               score: 90 },
      { value: 'Very Good', label: 'Very Good', desc: 'Minor surface marks',           score: 80 },
      { value: 'Good',      label: 'Good',      desc: 'Visible wear, no damage',       score: 70 },
    ],
    photo_angles: [
      { key: 'main',       label: 'Main view',    required: true  },
      { key: 'hallmark',   label: 'Hallmark',     required: false },
      { key: 'certificate',label: 'Certificate',  required: false },
      { key: 'box',        label: 'Box / pouch',  required: false },
    ],
  },

  art: {
    item_name: 'Piece',
    item_name_plural: 'Pieces',
    variant_name: 'Edition',
    variant_name_plural: 'Editions',
    has_authentication: true,
    attributes: [
      { key: 'artist',  label: 'Artist',     type: 'text',   required: true },
      { key: 'title',   label: 'Title',      type: 'text',   required: true },
      { key: 'medium',  label: 'Medium',     type: 'select', options: ['Print', 'Painting', 'Sculpture', 'Photography', 'Mixed Media', 'Other'], required: false },
      { key: 'year',    label: 'Year',       type: 'number', required: false },
      { key: 'edition', label: 'Edition No.', type: 'text',  required: false },
    ],
    condition_grades: [
      { value: 'Mint',      label: 'Mint',      desc: 'Perfect, never displayed',     score: 100 },
      { value: 'Excellent', label: 'Excellent', desc: 'No visible flaws',             score: 90 },
      { value: 'Very Good', label: 'Very Good', desc: 'Minor handling marks',         score: 80 },
      { value: 'Good',      label: 'Good',      desc: 'Light fading or edge wear',    score: 70 },
    ],
    photo_angles: [
      { key: 'front',       label: 'Full front',      required: true  },
      { key: 'detail',      label: 'Close-up detail', required: false },
      { key: 'signature',   label: 'Signature',       required: false },
      { key: 'certificate', label: 'Certificate',     required: false },
    ],
  },

  general: {
    item_name: 'Item',
    item_name_plural: 'Items',
    variant_name: 'Variant',
    variant_name_plural: 'Variants',
    has_authentication: false,
    attributes: [
      { key: 'name',     label: 'Name',     type: 'text', required: true },
      { key: 'brand',    label: 'Brand',    type: 'text', required: false },
      { key: 'category', label: 'Category', type: 'text', required: false },
    ],
    condition_grades: [
      { value: 'New',       label: 'New',       desc: 'Unused, as received',          score: 100 },
      { value: 'Excellent', label: 'Excellent', desc: 'Near-new condition',           score: 90 },
      { value: 'Good',      label: 'Good',      desc: 'Shows normal use',             score: 75 },
      { value: 'Fair',      label: 'Fair',      desc: 'Heavy use but functional',     score: 55 },
    ],
    photo_angles: [
      { key: 'main',   label: 'Main view', required: true  },
      { key: 'detail', label: 'Detail',    required: false },
    ],
  },
};

export type SchemaPresetKey = keyof typeof SCHEMA_PRESETS;

export const SCHEMA_PRESET_META: Record<SchemaPresetKey, { label: string; description: string }> = {
  sneakers:    { label: 'Sneakers',    description: 'Athletic & lifestyle footwear' },
  handbags:    { label: 'Handbags',    description: 'Luxury bags & accessories' },
  watches:     { label: 'Watches',     description: 'Timepieces & horology' },
  streetwear:  { label: 'Streetwear',  description: 'Clothing & apparel' },
  electronics: { label: 'Electronics', description: 'Phones, gadgets & tech' },
  jewelry:     { label: 'Jewelry',     description: 'Fine & fashion jewelry' },
  art:         { label: 'Art',         description: 'Prints, paintings & collectibles' },
  general:     { label: 'General',     description: 'Any other product type' },
};

/** Used when a business has no saved product type. Every live business has one saved (9 Dec 2026). */
export const DEFAULT_SCHEMA: ProductSchema = SCHEMA_PRESETS.general;
