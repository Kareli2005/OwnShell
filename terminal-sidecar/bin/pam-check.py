import ctypes
import ctypes.util
import sys

PAM_PROMPT_ECHO_OFF = 1
PAM_PROMPT_ECHO_ON = 2


class Message(ctypes.Structure):
    _fields_ = [("style", ctypes.c_int), ("text", ctypes.c_char_p)]


class Response(ctypes.Structure):
    _fields_ = [("text", ctypes.c_void_p), ("code", ctypes.c_int)]


Conversation = ctypes.CFUNCTYPE(
    ctypes.c_int,
    ctypes.c_int,
    ctypes.POINTER(ctypes.POINTER(Message)),
    ctypes.POINTER(ctypes.POINTER(Response)),
    ctypes.c_void_p,
)


class Conv(ctypes.Structure):
    _fields_ = [("conv", Conversation), ("data", ctypes.c_void_p)]


def check(service, username, password):
    """Return whether PAM accepts the password and the account."""
    libc = ctypes.CDLL(ctypes.util.find_library("c"))
    libc.calloc.restype = ctypes.c_void_p
    libc.strdup.restype = ctypes.c_void_p
    libc.strdup.argtypes = [ctypes.c_char_p]
    pam = ctypes.CDLL(ctypes.util.find_library("pam") or "libpam.so.0")

    @Conversation
    def answer(count, messages, responses, data):
        replies = libc.calloc(count, ctypes.sizeof(Response))
        responses[0] = ctypes.cast(replies, ctypes.POINTER(Response))
        for index in range(count):
            style = messages[index].contents.style
            if style == PAM_PROMPT_ECHO_OFF:
                responses[0][index].text = libc.strdup(password)
            elif style == PAM_PROMPT_ECHO_ON:
                responses[0][index].text = libc.strdup(username)
        return 0

    handle = ctypes.c_void_p()
    conv = Conv(answer, None)
    if pam.pam_start(service.encode(), username, ctypes.byref(conv), ctypes.byref(handle)) != 0:
        return False
    result = pam.pam_authenticate(handle, 0)
    if result == 0:
        result = pam.pam_acct_mgmt(handle, 0)
    pam.pam_end(handle, result)
    return result == 0


if __name__ == "__main__":
    password = sys.stdin.buffer.read(4096)
    sys.exit(0 if check(sys.argv[1], sys.argv[2].encode(), password) else 1)
