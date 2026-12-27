from rest_framework import permissions


ROL_JERARQUIA = {
    'ESTUDIANTE': 1,
    'DIRECTIVO': 2,
    'DOCENTE': 3,
    'COORDINADOR': 4,
    'ADMIN': 5,
}


def _tiene_nivel_minimo(usuario, nivel_requerido):
    if not usuario or not usuario.is_authenticated:
        return False
    if not hasattr(usuario, 'perfil'):
        return False
    rol = usuario.perfil.rol
    return ROL_JERARQUIA.get(rol, 0) >= nivel_requerido


def _obtener_rol(usuario):
    if not usuario or not usuario.is_authenticated:
        return None
    if not hasattr(usuario, 'perfil'):
        return None
    return usuario.perfil.rol


def RolesMinimo(nivel_minimo):
    class _RolPermission(permissions.BasePermission):
        def has_permission(self, request, view):
            return _tiene_nivel_minimo(request.user, nivel_minimo)
    return _RolPermission


class IsAdmin(permissions.BasePermission):
    message = 'Solo un administrador puede realizar esta acción.'

    def has_permission(self, request, view):
        return _tiene_nivel_minimo(request.user, ROL_JERARQUIA['ADMIN'])


class IsCoordinadorOrAdmin(permissions.BasePermission):
    message = 'Solo un coordinador o un administrador puede realizar esta acción.'

    def has_permission(self, request, view):
        return _tiene_nivel_minimo(request.user, ROL_JERARQUIA['COORDINADOR'])


class IsCoordinadorDirectivoOrAdminRead(permissions.BasePermission):
    """Permite lectura a coordinación y dirección, sin ampliar permisos de escritura."""

    def has_permission(self, request, view):
        if request.method not in permissions.SAFE_METHODS:
            return False
        rol = _obtener_rol(request.user)
        return rol in {'COORDINADOR', 'DIRECTIVO', 'ADMIN'}


class IsDocenteOrAbove(permissions.BasePermission):
    def has_permission(self, request, view):
        return _tiene_nivel_minimo(request.user, ROL_JERARQUIA['DOCENTE'])


class IsDirectivoOrAbove(permissions.BasePermission):
    def has_permission(self, request, view):
        return _tiene_nivel_minimo(request.user, ROL_JERARQUIA['DIRECTIVO'])


class IsCreadorProyecto(permissions.BasePermission):
    """Permite crear/editar proyectos solo a DOCENTE y ADMIN (HU-09, HU-11).

    El COORDINADOR solo revisa y aprueba; el DIRECTIVO solo lee (BUG-02)."""
    ROLES_PERMITIDOS = {'DOCENTE', 'ADMIN'}
    message = 'Solo un docente responsable o un administrador puede crear o editar proyectos.'

    def has_permission(self, request, view):
        usuario = request.user
        if not usuario or not usuario.is_authenticated:
            return False
        if not hasattr(usuario, 'perfil'):
            return False
        return usuario.perfil.rol in self.ROLES_PERMITIDOS


class PermissionMapMixin:
    permission_map = {
        'create': [IsCoordinadorOrAdmin],
        'update': [IsCoordinadorOrAdmin],
        'partial_update': [IsCoordinadorOrAdmin],
        'destroy': [IsCoordinadorOrAdmin],
        'default': [permissions.IsAuthenticated],
    }

    def get_permissions(self):
        permission_classes = self.permission_map.get(
            self.action,
            self.permission_map['default'],
        )
        return [permission() for permission in permission_classes]


ROLES_GESTION_PROYECTO = {'COORDINADOR', 'ADMIN'}


def puede_gestionar_proyecto(usuario, proyecto):
    """Responsable del proyecto, COORDINADOR o ADMIN.

    Lo usan el monitoreo ambiental (HU-18) y la gestión de dispositivos IoT.
    `usuario` es request.user (auth.User); el perfil se lee de `usuario.perfil`.
    """
    rol = _obtener_rol(usuario)
    if rol is None:
        return False
    if rol in ROLES_GESTION_PROYECTO:
        return True
    return proyecto.responsable_id is not None and proyecto.responsable_id == usuario.perfil.pk


# --- Políticas de seguimiento (avances y evidencias) ------------------------------

def puede_registrar_avance(usuario, actividad):
    """HU-15: quién puede registrar un avance en una actividad.

    - COORDINADOR y ADMIN: siempre.
    - Responsable de la actividad: sí.
    - DOCENTE: si es el responsable del proyecto.
    - ESTUDIANTE: solo si participa en el proyecto de la actividad (BUG-14).
    - DIRECTIVO: no (solo lectura).
    """
    rol = _obtener_rol(usuario)
    if rol is None or actividad is None:
        return False
    if rol in ROLES_GESTION_PROYECTO:
        return True
    perfil = usuario.perfil
    if actividad.responsable_id is not None and actividad.responsable_id == perfil.pk:
        return True
    proyecto = getattr(actividad, 'proyecto', None)
    if proyecto is None:
        return False
    if rol == 'DOCENTE':
        return proyecto.responsable_id == perfil.pk
    if rol == 'ESTUDIANTE':
        from proyectos.models import ParticipanteProyecto
        return ParticipanteProyecto.objects.filter(proyecto=proyecto, usuario=perfil).exists()
    return False


def puede_revisar_avance(usuario, avance):
    """HU-16: solo el docente responsable del proyecto o de la actividad, el COORDINADOR o el ADMIN."""
    rol = _obtener_rol(usuario)
    if rol is None or avance is None:
        return False
    if rol in ROLES_GESTION_PROYECTO:
        return True
    if rol == 'DOCENTE':
        perfil = usuario.perfil
        actividad = getattr(avance, 'actividad', None)
        proyecto = getattr(actividad, 'proyecto', None) if actividad else None
        if proyecto is not None and proyecto.responsable_id == perfil.pk:
            return True
        if actividad is not None and actividad.responsable_id == perfil.pk:
            return True
    return False


class PuedeRevisarAvance(permissions.BasePermission):
    """HU-16 (BUG-16): aprobar/rechazar avances solo el docente responsable, coordinador o admin."""
    message = 'Solo el docente responsable, un coordinador o un administrador puede revisar avances.'

    def has_permission(self, request, view):
        usuario = request.user
        return bool(usuario and usuario.is_authenticated and hasattr(usuario, 'perfil'))

    def has_object_permission(self, request, view, obj):
        return puede_revisar_avance(request.user, obj)


class PuedeEliminarEvidencia(permissions.BasePermission):
    """HU-17 (BUG-19): solo el autor de la evidencia o un administrador la elimina."""
    message = 'Solo el autor de la evidencia o un administrador puede eliminarla.'

    def has_permission(self, request, view):
        usuario = request.user
        return bool(usuario and usuario.is_authenticated and hasattr(usuario, 'perfil'))

    def has_object_permission(self, request, view, obj):
        if _obtener_rol(request.user) == 'ADMIN':
            return True
        autor_id = getattr(obj, 'autor_id', None)
        return autor_id is not None and autor_id == request.user.perfil.pk


class ProyectoSoloBorradorEditable(permissions.BasePermission):
    """HU-11 (BUG-04): solo se edita un proyecto en Borrador; el admin puede en cualquier estado."""
    message = 'Solo se puede editar un proyecto en estado Borrador.'

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if _obtener_rol(request.user) == 'ADMIN':
            return True
        return getattr(obj, 'estado', None) == 'BORRADOR'
