import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  icon: ReactNode;
  children: string;
};

// An icon and a mono label inside a 1px outline, at least 44px tall. Hover trades
// the two colors (.btn in the token stylesheet).
export function Button({ icon, children, type = "button", ...rest }: Props) {
  return (
    <button type={type} className="btn" {...rest}>
      {icon}
      {children}
    </button>
  );
}
