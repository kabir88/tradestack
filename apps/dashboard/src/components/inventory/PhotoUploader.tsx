'use client';

import { useState, useRef, type DragEvent, type ChangeEvent } from 'react';
import Image from 'next/image';
import { MdUpload, MdClose, MdShield } from 'react-icons/md';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import { getSchema } from '@/lib/schema';
import type { PairPhoto, PhotoAngle } from '@/lib/types';

interface FileItem {
  file: File;
  preview: string;
  angle: PhotoAngle;
  isAuthPhoto: boolean;
}

interface Props {
  pairId: string;
  onUploaded: (photos: PairPhoto[]) => void;
  existingCount?: number;
}

export function PhotoUploader({ pairId, onUploaded, existingCount = 0 }: Props) {
  const { success, error: toastError } = useToast();
  const schema = getSchema();
  const isSneakerMode = schema.variant_name === 'Colorway';
  const schemaAngles = schema.photo_angles.map((a) => ({
    angle: a.key.toUpperCase() as PhotoAngle,
    label: a.label,
  }));
  const defaultAngle: PhotoAngle = isSneakerMode && schemaAngles.length > 0
    ? schemaAngles[0]!.angle
    : 'DETAIL';

  const [items, setItems] = useState<FileItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const remaining = 10 - existingCount;

  function addFiles(files: FileList | null) {
    if (!files) return;
    const accepted = Array.from(files)
      .filter((f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
      .slice(0, remaining - items.length);

    const newItems: FileItem[] = accepted.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      angle: defaultAngle,
      isAuthPhoto: false,
    }));

    setItems((prev) => [...prev, ...newItems]);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  }

  function removeItem(idx: number) {
    setItems((prev) => {
      URL.revokeObjectURL(prev[idx]!.preview);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function updateItem(idx: number, patch: Partial<FileItem>) {
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  }

  async function upload() {
    if (!items.length) return;
    setUploading(true);
    try {
      const formData = new FormData();
      items.forEach((item) => formData.append('photos', item.file));
      formData.append('angles', JSON.stringify(items.map((i) => i.angle)));
      formData.append('isAuthPhoto', JSON.stringify(items.map((i) => i.isAuthPhoto)));

      const photos = await api.uploadFiles<PairPhoto[]>(`/inventory/pairs/${pairId}/photos`, formData);
      items.forEach((item) => URL.revokeObjectURL(item.preview));
      setItems([]);
      onUploaded(photos);
      success(`${photos.length} photo${photos.length === 1 ? '' : 's'} uploaded`);
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      {items.length < remaining && (
        <div
          onDrop={onDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => inputRef.current?.click()}
          className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50 transition-colors"
        >
          <MdUpload className="text-3xl text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-700">Drop photos here or click to select</p>
          <p className="text-xs text-gray-400 mt-1">JPEG, PNG or WebP · Max 5 MB each · {remaining - items.length} remaining</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => addFiles(e.target.files)}
          />
        </div>
      )}

      {/* Preview grid */}
      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {items.map((item, i) => (
            <div key={i} className="relative bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
              <div className="relative aspect-square">
                <Image src={item.preview} alt="preview" fill className="object-cover" sizes="200px" />
                <button
                  onClick={() => removeItem(i)}
                  className="absolute top-2 right-2 w-6 h-6 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center"
                >
                  <MdClose className="text-white text-sm" />
                </button>
              </div>
              <div className="p-2 space-y-1.5">
                {isSneakerMode && schemaAngles.length > 0 && (
                  <select
                    value={item.angle}
                    onChange={(e) => updateItem(i, { angle: e.target.value as PhotoAngle })}
                    className="w-full text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                  >
                    {schemaAngles.map(({ angle, label }) => (
                      <option key={angle} value={angle}>{label}</option>
                    ))}
                  </select>
                )}
                {schema.has_authentication && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.isAuthPhoto}
                      onChange={(e) => updateItem(i, { isAuthPhoto: e.target.checked })}
                      className="w-3.5 h-3.5 accent-emerald-600"
                    />
                    <MdShield className="text-emerald-600 text-xs" />
                    <span className="text-xs text-gray-600">Auth photo</span>
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <button
          onClick={() => { void upload(); }}
          disabled={uploading}
          className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-xl transition-colors"
        >
          {uploading ? 'Uploading…' : `Upload ${items.length} photo${items.length === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  );
}
