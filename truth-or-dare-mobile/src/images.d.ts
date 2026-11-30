/** A picture imported from assets/: Metro bundles it with the app and the import is its asset. */
declare module '*.png' {
  const asset: number;
  export default asset;
}
