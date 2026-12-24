import { Redirect } from 'expo-router'

/** An old or mistyped link: the start screen routes to the right place for whoever is signed in. */
export default function NotFound() {
  return <Redirect href="/" />
}
