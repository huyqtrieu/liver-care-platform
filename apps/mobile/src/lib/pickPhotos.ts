import * as ImagePicker from 'expo-image-picker'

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
  return res.canceled ? 0 : res.assets.length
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
      quality: 0.7,
    }),
  )
}
