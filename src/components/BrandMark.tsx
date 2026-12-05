export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap shrink-0 ${light ? '-ml-3.5' : ''}`}>
      <img
        src={`${import.meta.env.BASE_URL}assets/aistudio/Screenshot_2026-12-04_054232_0e67527c.png`}
        alt="HG94K"
        referrerPolicy="no-referrer"
        className={`w-auto object-contain select-none ${
          light
            ? 'h-10 brightness-[1.07] contrast-[1.08] invert hue-rotate-180 mix-blend-screen'
            : 'h-10 mix-blend-multiply brightness-[1.07] contrast-[1.08]'
        }`}
      />
    </span>
  );
}
