import * as DocumentPicker from 'expo-document-picker'
import { Directory, File, Paths } from 'expo-file-system'
import * as ImagePicker from 'expo-image-picker'
import { Platform } from 'react-native'

/** The pickers copy every photo and PDF into the app's cache: drop one copy as soon as it is no longer needed. */
export function dropPicked(uri: string) {
  if (Platform.OS === 'web') return
  try {
    new File(uri).delete()
  } catch {
    // Already gone, or the system cleared the cache.
  }
}

/** Every copy left behind (cancelled, crashed, signed out): app start and real sign-out call this. */
export function clearPicked() {
  if (Platform.OS === 'web') return
  for (const name of ['ImagePicker', 'DocumentPicker']) {
    try {
      const dir = new Directory(Paths.cache, name)
      if (dir.exists) dir.delete()
    } catch {
      // Cache cleanup is best effort; the next start tries again.
    }
  }
}

/**
 * Opens the photo library and returns how many photos were chosen (0 if cancelled).
 * shortcut: only the count is kept because the mock API stores no files; upload the
 * returned assets once a real storage endpoint exists.
 */
export async function pickPhotos(limit = 5): Promise<number> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 0.7,
  })
  if (res.canceled) return 0
  for (const a of res.assets) dropPicked(a.uri)
  return res.assets.length
}

export type PageShot = { uri: string; width: number; height: number; mime: string }

/** Thrown by takePage() when camera access is refused; the library picker still works. */
export class CameraDeniedError extends Error {
  readonly code = 'camera-denied'
  constructor() {
    super('camera-denied')
  }
}

const toPages = (res: ImagePicker.ImagePickerResult): PageShot[] =>
  res.canceled
    ? []
    : res.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height, mime: a.mimeType ?? 'image/jpeg' }))

/** One camera shot of a result sheet ([] if cancelled). EXIF stays off (picker default), and shots are not saved to the gallery. */
export async function takePage(): Promise<PageShot[]> {
  const perm = await ImagePicker.requestCameraPermissionsAsync()
  if (!perm.granted) throw new CameraDeniedError()
  return toPages(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 }))
}

/** Result pages from the photo library, in the order picked ([] if cancelled). */
export async function pickPages(limit: number): Promise<PageShot[]> {
  return toPages(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: limit,
      // iOS returns the pages in any order without this.
      orderedSelection: true,
      quality: 0.7,
    }),
  )
}

/** A file for the real upload (M3.15). Size falls back to reading the file when the picker leaves it out. */
export type UploadPick = { uri: string; name: string; mime?: string; size?: number; blob?: Blob }

const withSize = (p: UploadPick): UploadPick =>
  p.size || Platform.OS === 'web' ? p : { ...p, size: new File(p.uri).size }

/** One photo of a result sheet from the library (undefined if cancelled). */
export async function pickUploadImage(): Promise<UploadPick | undefined> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 })
  const a = res.canceled ? undefined : res.assets[0]
  if (!a) return undefined
  return withSize({
    uri: a.uri,
    name: a.fileName ?? 'anh-ket-qua.jpg',
    mime: a.file?.type || a.mimeType,
    size: a.file?.size ?? a.fileSize,
    blob: a.file,
  })
}

/** One PDF (D13: expo-document-picker); undefined if cancelled. */
export async function pickUploadPdf(): Promise<UploadPick | undefined> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true })
  const a = res.canceled ? undefined : res.assets[0]
  if (!a) return undefined
  return withSize({ uri: a.uri, name: a.name, mime: a.mimeType, size: a.size, blob: a.file })
}
