package app.natampa;

import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;

/** Estado do controle: botões, analógicos e gatilhos, de qualquer marca que o Android reconheça. */
final class Controle {
    // mesma ordem usada pelo jogo
    private static final int A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, START = 6, SELECT = 7, UP = 8, DOWN = 9, LEFT = 10, RIGHT = 11, LT = 12, RT = 13, L3 = 14, R3 = 15;
    private int keys, axes, latched, device = -2;
    private float lx, ly, rx, ry;
    private boolean seen;
    private String name = "";

    static boolean isPad(int source) {
        return (source & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (source & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    /** Alguns celulares registram o leitor de digital como controle; só vale quem tem botão A e analógico. */
    static boolean real(InputDevice d) {
        if (d == null || d.isVirtual() || !isPad(d.getSources())) return false;
        return d.hasKeys(KeyEvent.KEYCODE_BUTTON_A)[0] && d.getMotionRange(MotionEvent.AXIS_X) != null;
    }

    static InputDevice find() {
        for (int id : InputDevice.getDeviceIds()) { InputDevice d = InputDevice.getDevice(id); if (real(d)) return d; }
        return null;
    }

    private static int bit(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: return A;
            case KeyEvent.KEYCODE_BUTTON_B: return B;
            case KeyEvent.KEYCODE_BUTTON_X: return X;
            case KeyEvent.KEYCODE_BUTTON_Y: return Y;
            case KeyEvent.KEYCODE_BUTTON_L1: return LB;
            case KeyEvent.KEYCODE_BUTTON_R1: return RB;
            case KeyEvent.KEYCODE_BUTTON_L2: return LT;
            case KeyEvent.KEYCODE_BUTTON_R2: return RT;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return L3;
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return R3;
            case KeyEvent.KEYCODE_BUTTON_START: case KeyEvent.KEYCODE_MENU: case KeyEvent.KEYCODE_BUTTON_MODE: return START;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return SELECT;
            case KeyEvent.KEYCODE_DPAD_UP: return UP;
            case KeyEvent.KEYCODE_DPAD_DOWN: return DOWN;
            case KeyEvent.KEYCODE_DPAD_LEFT: return LEFT;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return RIGHT;
            case KeyEvent.KEYCODE_DPAD_CENTER: return A;
            default: return -1;
        }
    }

    private void from(int id, InputDevice d) {
        seen = true;
        if (id == device) return;
        device = id; keys = axes = 0; lx = ly = rx = ry = 0;
        name = d == null || d.getName() == null ? "" : d.getName().replace('|', ' ');
    }

    synchronized boolean key(KeyEvent e) {
        InputDevice d = e.getDevice();
        if (!KeyEvent.isGamepadButton(e.getKeyCode()) && !isPad(e.getSource()) && !real(d)) return false;
        int b = bit(e.getKeyCode());
        if (b < 0) return false;
        from(e.getDeviceId(), d);
        if (e.getAction() == KeyEvent.ACTION_DOWN) { if (e.getRepeatCount() == 0) latched |= 1 << b; keys |= 1 << b; }
        else if (e.getAction() == KeyEvent.ACTION_UP) keys &= ~(1 << b);
        return true;
    }

    private static boolean has(InputDevice d, int axis) { return d != null && d.getMotionRange(axis) != null; }

    /** Gatilho de 0 a 1, mesmo nos controles em que ele descansa em -1. */
    private static float pull(MotionEvent e, InputDevice d, int axis) {
        InputDevice.MotionRange r = d == null ? null : d.getMotionRange(axis);
        float v = e.getAxisValue(axis);
        return r != null && r.getMin() < -0.5f ? (v + 1) / 2 : v;
    }

    private static int hat(float x, float y) {
        return (y < -0.5f ? 1 << UP : 0) | (y > 0.5f ? 1 << DOWN : 0) | (x < -0.5f ? 1 << LEFT : 0) | (x > 0.5f ? 1 << RIGHT : 0);
    }

    synchronized boolean motion(MotionEvent e) {
        if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK || e.getActionMasked() != MotionEvent.ACTION_MOVE) return false;
        InputDevice d = e.getDevice();
        from(e.getDeviceId(), d);
        lx = e.getAxisValue(MotionEvent.AXIS_X); ly = e.getAxisValue(MotionEvent.AXIS_Y);
        boolean zIsTrigger = has(d, MotionEvent.AXIS_RX) && has(d, MotionEvent.AXIS_RY) && !has(d, MotionEvent.AXIS_LTRIGGER) && !has(d, MotionEvent.AXIS_BRAKE);
        float l, r;
        if (zIsTrigger) {
            rx = e.getAxisValue(MotionEvent.AXIS_RX); ry = e.getAxisValue(MotionEvent.AXIS_RY);
            l = pull(e, d, MotionEvent.AXIS_Z); r = pull(e, d, MotionEvent.AXIS_RZ);
        } else {
            rx = e.getAxisValue(MotionEvent.AXIS_Z); ry = e.getAxisValue(MotionEvent.AXIS_RZ);
            l = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
            r = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
        }
        // o Android junta vários movimentos num só: um toque rápido pode estar no meio deles
        for (int i = 0; i < e.getHistorySize(); i++) {
            int was = hat(e.getHistoricalAxisValue(MotionEvent.AXIS_HAT_X, i), e.getHistoricalAxisValue(MotionEvent.AXIS_HAT_Y, i));
            float hl = zIsTrigger ? 0 : Math.max(e.getHistoricalAxisValue(MotionEvent.AXIS_LTRIGGER, i), e.getHistoricalAxisValue(MotionEvent.AXIS_BRAKE, i));
            float hr = zIsTrigger ? 0 : Math.max(e.getHistoricalAxisValue(MotionEvent.AXIS_RTRIGGER, i), e.getHistoricalAxisValue(MotionEvent.AXIS_GAS, i));
            if (hl > 0.4f) was |= 1 << LT; else if (hl > 0.25f) was |= axes & 1 << LT;
            if (hr > 0.4f) was |= 1 << RT; else if (hr > 0.25f) was |= axes & 1 << RT;
            latched |= was & ~axes & ~keys; axes = was;
        }
        int now = hat(e.getAxisValue(MotionEvent.AXIS_HAT_X), e.getAxisValue(MotionEvent.AXIS_HAT_Y));
        if (l > ((axes & 1 << LT) != 0 ? 0.25f : 0.4f)) now |= 1 << LT;
        if (r > ((axes & 1 << RT) != 0 ? 0.25f : 0.4f)) now |= 1 << RT;
        latched |= now & ~axes & ~keys; axes = now;
        return true;
    }

    /** Aparelhos ligados mudaram. Devolve true se o controle em uso saiu. */
    synchronized boolean changed(int removed) {
        InputDevice d = find();
        boolean lost = seen && removed == device;
        if (lost) { keys = axes = latched = 0; lx = ly = rx = ry = 0; device = -2; seen = false; name = ""; }
        if (d != null) from(d.getId(), d);
        return lost;
    }

    synchronized void release() { keys = axes = latched = 0; lx = ly = rx = ry = 0; }
    synchronized int device() { return seen ? device : -2; }

    /** Lido pelo jogo uma vez por quadro. */
    synchronized String read() {
        int hit = latched; latched = 0;
        return (seen ? "1|" : "0|") + (keys | axes) + "|" + hit + "|" + lx + "|" + ly + "|" + rx + "|" + ry + "|" + name;
    }
}
