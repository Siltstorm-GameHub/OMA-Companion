/* eslint-disable @next/next/no-img-element -- Ersatz für next/image und next/link außerhalb von Next */
/** next/image, next/link und next/navigation im mitgelieferten Overlay: dort gibt es kein Next. */
export default function Shim({ unoptimized, priority, prefetch, fill, src, alt, href, ...rest }: Record<string, unknown>) {
  void unoptimized; void priority; void prefetch; void fill;
  if (src !== undefined) return <img src={src as string} alt={(alt as string) ?? ""} {...rest} />;
  return <a href={href as string} {...rest} />;
}
export const useRouter = () => ({ push() {}, replace() {}, refresh() {}, back() {} });
export const usePathname = () => "/";
export const useSearchParams = () => new URLSearchParams();
