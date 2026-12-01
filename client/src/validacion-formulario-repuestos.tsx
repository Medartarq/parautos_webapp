import { useId, useState, type ComponentProps } from "react";

type Errores = Partial<Record<string, string>>;

export function usarValidacionFormulario(validar: (form: FormData) => Errores) {
  const [errores, setErrores] = useState<Errores>();

  return {
    errores,
    revisar(form: HTMLFormElement) {
      const resultado = validar(new FormData(form));
      setErrores(resultado);
      if (!Object.values(resultado).some(Boolean)) return true;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return false;
    },
    actualizar(form: HTMLFormElement) {
      if (errores) setErrores(validar(new FormData(form)));
    },
    limpiar() {
      setErrores(undefined);
    },
  };
}

export function CampoFormularioRepuestos({ error, ...input }: ComponentProps<"input"> & { error?: string }) {
  const errorId = useId();
  return (
    <div className="parts-form-field">
      <input {...input} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} />
      {error && <small id={errorId}>{error}</small>}
    </div>
  );
}
