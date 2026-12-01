import { useEffect, useState, type FormEvent } from "react";
import { solicitarApi } from "./cliente-api";
import { ManagedUserInput, managedUserSchema } from "@parautos/shared";

type UsuarioGestionado = {
  id: number;
  names: string;
  username: string;
  email: string;
  role: "SUPERADMINISTRADOR" | "ADMINISTRADOR" | "ASESOR";
  active: boolean;
  createdAt: string;
  deactivatedAt?: string;
  anonymizedAt?: string;
  canDelete: boolean;
  deleteHint: string;
};

export function VistaUsuarios({ idUsuarioActual }: { idUsuarioActual: number }) {
  const [users, setUsers] = useState<UsuarioGestionado[]>([]);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [editingUser, setEditingUser] = useState<UsuarioGestionado | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const load = async () => {
    try {
      setError(undefined);
      setUsers((await solicitarApi<{ users: UsuarioGestionado[] }>("/users")).users);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible cargar usuarios.");
    }
  };

  useEffect(() => {
    void load();
  }, []);
  type CampoUsuario = keyof ManagedUserInput;
  const [erroresAlta, setErroresAlta] = useState<Partial<Record<CampoUsuario, string>>>({});
  const create = async (event: FormEvent<HTMLFormElement>) => {

    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const mensajes: Record<CampoUsuario, string> = {
      names: "Ingresa entre 3 y 120 caracteres.",
      username: "Usa de 3 a 80 letras, números, puntos, guiones o guiones bajos.",
      email: "Ingresa un correo válido de hasta 150 caracteres.",
      role: "Selecciona Asesor o Administrador.",
      password: "Ingresa una contraseña de 12 a 128 caracteres.",
    };

    const resultado = managedUserSchema.safeParse(Object.fromEntries(form));
    const errores: Partial<Record<CampoUsuario, string>> = {};
    if (!resultado.success) {
      for (const issue of resultado.error.issues) {
        const campo = issue.path[0] as CampoUsuario;
        errores[campo] = mensajes[campo];
      }
      setErroresAlta(errores);
      return;
    }

    setErroresAlta({});
    setSaving(true);
    setMessage(undefined);
    setError(undefined);
    try {
      await solicitarApi("/users", {
        method: "POST",
        body: JSON.stringify({
          names: form.get("names"),
          username: form.get("username"),
          email: form.get("email"),
          role: form.get("role"),
          password: form.get("password")
        }),
      });
      formElement.reset();
      setMessage("Usuario creado correctamente.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible crear el usuario.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (user: UsuarioGestionado) => {
    const action = user.active ? "desactivar" : "activar";
    if (!window.confirm(`¿Confirma ${action} la cuenta de ${user.names}?`)) return;
    setError(undefined);
    try {
      await solicitarApi(`/users/${user.id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ active: !user.active }),
      });
      setMessage(`Cuenta ${user.active ? "desactivada" : "activada"} correctamente.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible actualizar el usuario.");
    }
  };

  const remove = async (user: UsuarioGestionado) => {
    const action =
      user.deleteHint === "Anonimizar y retirar acceso"
        ? "anonimizar y retirar el acceso de"
        : "eliminar permanentemente a";
    if (
      !window.confirm(
        `¿Confirma ${action} ${user.names}? Esta acción no se puede deshacer.`
      )
    )
      return;
    setError(undefined);
    try {
      await solicitarApi(`/users/${user.id}`, { method: "DELETE" });
      setMessage(
        user.deleteHint === "Anonimizar y retirar acceso"
          ? "Cuenta anonimizada y acceso retirado correctamente."
          : "Usuario eliminado permanentemente."
      );
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "No fue posible retirar el usuario."
      );
    }
  };

  const openEditModal = (user: UsuarioGestionado) => {
    setEditingUser(user);
    setError(undefined);
    setMessage(undefined);
  };

  const closeEditModal = () => {
    setEditingUser(null);
    setError(undefined);
    setMessage(undefined);
  };

  const isEditingSelf = editingUser ? editingUser.id === idUsuarioActual : false;

  const saveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser) return;
    const form = new FormData(event.currentTarget);
    const names = String(form.get("names") || "").trim();
    const email = String(form.get("email") || "").trim();
    const username = String(form.get("username") || "").trim();
    const newPassword = String(form.get("newPassword") || "").trim();
    const body: Record<string, string | boolean> = {};
    if (names) body.names = names;
    if (email) body.email = email;
    if (username) body.username = username;
    if (newPassword) body.newPassword = newPassword;
    if (!isEditingSelf) {
      const role = String(form.get("role") || "").trim();
      const active = form.get("active") === "on";
      if (role) body.role = role;
      body.active = active;
    }
    if (Object.keys(body).length === 0) {
      setError("Debe proporcionar al menos un campo para actualizar.");
      return;
    }
    setEditSaving(true);
    setError(undefined);
    setMessage(undefined);
    try {
      await solicitarApi(`/users/${editingUser.id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      closeEditModal();
      setMessage("Usuario actualizado correctamente.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible actualizar el usuario.");
    } finally {
      setEditSaving(false);
    }
  };

  const visibleUsers = users.filter(
    (user) =>
      `${user.names} ${user.username} ${user.email} ${user.role}`
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase())
  );
  const activeCount = users.filter((user) => user.active).length;

  const roleLabel = (role: string) => {
    if (role === "SUPERADMINISTRADOR") return "Superadministrador";
    if (role === "ADMINISTRADOR") return "Administrador";
    return "Asesor";
  };

  const roleClass = (role: string) => {
    if (role === "SUPERADMINISTRADOR") return "superadmin";
    if (role === "ADMINISTRADOR") return "admin";
    return "advisor";
  };

  return (
    <>
      <div className="page-head users-page-head">
        <div>
          <h1>Usuarios</h1>
          <p>Administra accesos operativos y administrativos de PARAUTOS.</p>
        </div>
        <span className="users-count">
          {activeCount} activo{activeCount === 1 ? "" : "s"} · {users.length} total
        </span>
      </div>
      <section className="card users-create">
        <header>
          <div>
            <h2>Crear usuario</h2>
            <p>Las cuentas nuevas quedan activas inmediatamente.</p>
          </div>
        </header>
        <form noValidate onSubmit={(event) => void create(event)}>
          <div className="users-form-grid">
            <label>
              Nombres y apellidos
              <input
                name="names"
                autoComplete="name"
                required
                aria-invalid={Boolean(erroresAlta.names)}
                aria-describedby={erroresAlta.names ? "alta-nombres-error" : undefined}
                placeholder="Ej. Ana Pérez"
                minLength={3}
                onChange={() => setErroresAlta((actuales) => ({
                  ...actuales,
                  names: undefined,
                }))}
              />
              {erroresAlta.names && (
                <small id="alta-nombres-error" className="form-error">
                  {erroresAlta.names}
                </small>
              )}
            </label>
            <label>
              Usuario
              <input
                name="username"
                placeholder="ana.perez"
                aria-invalid={Boolean(erroresAlta.username)}
                aria-describedby={erroresAlta.username ? "alta-usuario-error" : undefined}
                pattern="[a-zA-Z0-9._\\-]+"
                minLength={3}
                autoComplete="username"
                required
                onChange={() => setErroresAlta((actuales) => ({
                  ...actuales,
                  username: undefined,
                }))}
              />
              {erroresAlta.username && (
                <small id="alta-usuario-error" className="form-error">
                  {erroresAlta.username}
                </small>
              )}
            </label>
            <label>
              Correo corporativo
              <input
                name="email"
                type="email"
                aria-invalid={Boolean(erroresAlta.email)}
                aria-describedby={erroresAlta.email ? "alta-correo-error" : undefined}
                placeholder="ana@empresa.com"
                autoComplete="email"
                required
                onChange={() => setErroresAlta((actuales) => ({
                  ...actuales,
                  email: undefined,
                }))}
              />
              {erroresAlta.email && (
                <small id="alta-correo-error" className="form-error">
                  {erroresAlta.email}
                </small>
              )}
            </label>
            <label>
              Rol
              <select name="role" defaultValue="ASESOR">
                <option value="ASESOR">Asesor — gestión operativa</option>
                <option value="ADMINISTRADOR">Administrador — todos los módulos, sin gestión de cuentas</option>
              </select>
            </label>
            <label className="users-password">
              Contraseña inicial
              <div>
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  aria-invalid={Boolean(erroresAlta.password)}
                  aria-describedby={erroresAlta.password ? "alta-contrasena-error" : undefined}
                  minLength={12}
                  autoComplete="new-password"
                  required
                  onChange={() => setErroresAlta((actuales) => ({
                    ...actuales,
                    password: undefined,
                  }))}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? "Ocultar" : "Mostrar"}
                </button>
              </div>
              {erroresAlta.password && (
                <small id="alta-contrasena-error" className="form-error">
                  {erroresAlta.password}
                </small>
              )}
            </label>
            <aside className="users-access-guide">
              <strong>Acceso inicial seguro</strong>
              <span>
                Use una contraseña temporal de al menos 12 caracteres y compártala mediante un canal seguro.
              </span>
            </aside>
          </div>
          <footer>
            <p>El usuario podrá iniciar sesión al finalizar la creación.</p>
            <button type="submit" className="btn primary" disabled={saving}>
              {saving ? "Creando usuario..." : "Crear usuario"}
            </button>
          </footer>
        </form>
      </section>
      {message && (
        <p className="users-notice success-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="users-notice form-error" role="alert">{error}</p>
      )}
      <section className="card users-directory">
        <header>
          <div>
            <h2>Directorio de usuarios</h2>
            <p>Consulta el acceso y estado de cada cuenta.</p>
          </div>
          <label className="users-search">
            <span>Buscar</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, usuario o correo"
            />
          </label>
        </header>
        {visibleUsers.length ? (
          <>
            <div className="users-table-head">
              <span>Usuario</span>
              <span>Rol</span>
              <span>Estado</span>
              <span>Acciones</span>
            </div>
            <div className="users-list">
              {visibleUsers.map((user) => {
                const isCurrentUser = user.id === idUsuarioActual;
                return (
                  <article
                    key={user.id}
                    className={!user.active ? "inactive" : ""}
                  >
                    <div className="user-identity">
                      <span className="user-avatar" aria-hidden="true">
                        {user.names.trim().slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <strong>{user.names}</strong>
                        <small>
                          @{user.username} · {user.email}
                        </small>
                      </div>
                    </div>
                    <span
                      className={`user-role ${roleClass(user.role)}`}
                    >
                      {roleLabel(user.role)}
                    </span>
                    <div className="user-status">
                      <span
                        className={`user-state ${user.active ? "active" : "inactive"
                          }`}
                      >
                        {user.anonymizedAt ? "Anonimizado" : user.active ? "Activo" : "Inactivo"}
                      </span>
                      {isCurrentUser && <small className="user-current">Cuenta actual</small>}
                    </div>
                    <div className="user-actions">
                      {!user.anonymizedAt && (
                        <button
                          className="btn user-toggle"
                          onClick={() => void openEditModal(user)}
                        >
                          Editar
                        </button>
                      )}
                      {!isCurrentUser && !user.anonymizedAt && (
                        <button
                          className="btn user-toggle"
                          onClick={() => void toggle(user)}
                        >
                          {user.active ? "Desactivar" : "Activar"}
                        </button>
                      )}
                      {!isCurrentUser &&
                        (user.canDelete ? (
                          <button
                            className="btn user-delete"
                            onClick={() => void remove(user)}
                          >
                            {user.deleteHint}
                          </button>
                        ) : (
                          !user.anonymizedAt && (
                            <button
                              className="btn user-pending-delete"
                              disabled
                              title={user.deleteHint}
                            >
                              {user.deleteHint}
                            </button>
                          )
                        )
                        )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="empty">No se encontraron usuarios con esa búsqueda.</div>
        )}
      </section>
      {editingUser && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div className="modal-content card" onClick={(event) => event.stopPropagation()}>
            <button className="btn small" type="button" onClick={closeEditModal} style={{ position: "absolute", top: "10px", right: "12px", padding: "4px 8px", fontSize: "12px" }}>×</button>
            <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: 18 }}>Editar Usuario</h3>
            <p style={{ color: "#666", marginBottom: 18 }}>Modifica los datos de <strong>{editingUser.names}</strong> (@{editingUser.username}).</p>
            <form onSubmit={saveEdit} style={{ display: "grid", gap: 12 }}>
              {!isEditingSelf ? (
                <>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Nombres y apellidos
                    <input name="names" defaultValue={editingUser.names} minLength={3} maxLength={120} style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Nombre de usuario (Username)
                    <input name="username" defaultValue={editingUser.username} minLength={3} maxLength={80} pattern="[a-zA-Z0-9._-]+" style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Correo corporativo
                    <input name="email" type="email" defaultValue={editingUser.email} maxLength={150} style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Rol
                    <select name="role" defaultValue={editingUser.role} style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }}>
                      <option value="ASESOR">Asesor — gestión operativa</option>
                      <option value="ADMINISTRADOR">Administrador — todos los módulos, sin gestión de cuentas</option>
                      <option value="SUPERADMINISTRADOR">Superadministrador — acceso total y cuentas</option>
                    </select>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#333" }}>
                    <input type="checkbox" name="active" defaultChecked={editingUser.active} />
                    <span>Cuenta activa (puede iniciar sesión)</span>
                  </label>
                  <div style={{ marginTop: 20, paddingTop: 20, borderTop: "1px solid #eee" }}>
                    <h4 style={{ marginBottom: 10, fontSize: "0.95rem", color: "#17202b" }}>Restablecer Contraseña</h4>
                    <p style={{ fontSize: "0.85rem", color: "#666", marginBottom: 10 }}>
                      Asigna una contraseña temporal. El usuario deberá usarla para iniciar sesión.
                    </p>
                    <input name="newPassword" type="password" placeholder="Nueva contraseña temporal (ej. Parautos2026!)" minLength={12} maxLength={128} style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                    <small style={{ color: "#666", fontSize: "0.8rem" }}>Mínimo 12 caracteres. Déjalo vacío para no cambiarla.</small>
                  </div>
                </>
              ) : (
                <>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Nombres y apellidos
                    <input name="names" defaultValue={editingUser.names} minLength={3} maxLength={120} style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Nombre de usuario (Username)
                    <input name="username" defaultValue={editingUser.username} minLength={3} maxLength={80} pattern="[a-zA-Z0-9._-]+" style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#333" }}>
                    Correo corporativo
                    <input name="email" type="email" defaultValue={editingUser.email} maxLength={150} style={{ width: "100%", padding: "8px 10px", border: "1px solid #cfd9e5", borderRadius: 8, font: "inherit" }} />
                  </label>
                </>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                <button type="button" className="btn" onClick={closeEditModal} style={{ minHeight: 38 }}>Cancelar</button>
                <button type="submit" className="btn primary" disabled={editSaving} style={{ minHeight: 38 }}>{editSaving ? "Guardando..." : "Guardar cambios"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
