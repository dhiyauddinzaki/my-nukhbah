import { cn } from "@/lib/utils";
import { HayaaIcon, type HayaaIconName } from "./HayaaIcon";

type HayaaFieldProps = React.ComponentProps<"div"> & {
  label?: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
};

export function HayaaField({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  ...props
}: HayaaFieldProps) {
  return (
    <div className={cn("field", className)} {...props}>
      {label && <label className="label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="help hayaa-error">{error}</p> : hint ? <p className="help">{hint}</p> : null}
    </div>
  );
}

type HayaaControlProps = {
  icon?: HayaaIconName;
  error?: boolean;
  wrapperClassName?: string;
};

export function HayaaInput({
  icon,
  error,
  wrapperClassName,
  className,
  ...props
}: React.ComponentProps<"input"> & HayaaControlProps) {
  return (
    <div className={cn("input", error && "err", wrapperClassName)}>
      {icon && <HayaaIcon name={icon} size={16} />}
      <input className={cn("v", className)} {...props} />
    </div>
  );
}

export function HayaaTextarea({
  icon,
  error,
  wrapperClassName,
  className,
  ...props
}: React.ComponentProps<"textarea"> & HayaaControlProps) {
  return (
    <div className={cn("input", "ta", error && "err", wrapperClassName)}>
      {icon && <HayaaIcon name={icon} size={16} />}
      <textarea className={cn("v", className)} {...props} />
    </div>
  );
}

export function HayaaSelect({
  icon,
  error,
  wrapperClassName,
  className,
  children,
  ...props
}: React.ComponentProps<"select"> & HayaaControlProps) {
  return (
    <div className={cn("input", error && "err", wrapperClassName)}>
      {icon && <HayaaIcon name={icon} size={16} />}
      <select className={cn("v", className)} {...props}>{children}</select>
    </div>
  );
}

type HayaaCheckboxProps = React.ComponentProps<"input"> & {
  label?: React.ReactNode;
};

export function HayaaCheckbox({ label, className, ...props }: HayaaCheckboxProps) {
  return (
    <label className="hayaa-check">
      <input type="checkbox" className={cn("hayaa-check-input", className)} {...props} />
      <span className="cbx"><HayaaIcon name="check" size={14} /></span>
      {label && <span>{label}</span>}
    </label>
  );
}

type HayaaToggleProps = React.ComponentProps<"input"> & {
  label?: React.ReactNode;
};

export function HayaaToggle({ label, className, ...props }: HayaaToggleProps) {
  return (
    <label className="hayaa-toggle">
      <input type="checkbox" className={cn("hayaa-toggle-input", className)} {...props} />
      <span className="tog" aria-hidden="true" />
      {label && <span>{label}</span>}
    </label>
  );
}
