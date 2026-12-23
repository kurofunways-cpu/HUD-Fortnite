import org.objectweb.asm.*;
import org.objectweb.asm.tree.*;

import java.nio.file.*;
import java.util.*;
import java.util.stream.*;

/** O dx não entende lambdas. Troca cada uma por uma classe comum, sem mudar o código-fonte. */
public class Desugar implements Opcodes {
    static final Map<String, byte[]> extra = new LinkedHashMap<>();

    public static void main(String[] a) throws Exception {
        Path root = Paths.get(a[0]);
        List<Path> files;
        try (Stream<Path> s = Files.walk(root)) { files = s.filter(p -> p.toString().endsWith(".class")).collect(Collectors.toList()); }
        int total = 0;
        for (Path p : files) {
            ClassNode c = new ClassNode();
            new ClassReader(Files.readAllBytes(p)).accept(c, 0);
            int n = convert(c);
            if (n == 0) continue;
            total += n;
            ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
            c.accept(w);
            Files.write(p, w.toByteArray());
        }
        for (Map.Entry<String, byte[]> e : extra.entrySet()) Files.write(root.resolve(e.getKey() + ".class"), e.getValue());
        System.out.println("lambdas convertidas: " + total);
    }

    static int convert(ClassNode c) {
        int n = 0;
        Set<String> open = new HashSet<>();
        List<MethodNode> added = new ArrayList<>();
        for (MethodNode m : c.methods)
            for (AbstractInsnNode i : m.instructions.toArray()) {
                if (!(i instanceof InvokeDynamicInsnNode)) continue;
                InvokeDynamicInsnNode d = (InvokeDynamicInsnNode) i;
                if (!d.bsm.getOwner().equals("java/lang/invoke/LambdaMetafactory") || !d.bsm.getName().equals("metafactory"))
                    throw new IllegalStateException(c.name + "." + m.name + ": " + d.bsm);
                Handle h = (Handle) d.bsmArgs[1];
                MethodNode target = h.getOwner().equals(c.name) ? find(c, h) : null;
                if (target != null && (target.access & ACC_PRIVATE) != 0) {
                    if (target.name.startsWith("lambda$")) open.add(target.name + target.desc);
                    else h = accessor(c, target, h, n, added);
                }
                String name = c.name + "$$L" + n++;
                extra.put(name, build(name, d, (Type) d.bsmArgs[0], h, (Type) d.bsmArgs[2]));
                m.instructions.set(d, new MethodInsnNode(INVOKESTATIC, name, "make", d.desc, false));
            }
        for (MethodNode m : c.methods) if (open.contains(m.name + m.desc)) m.access &= ~ACC_PRIVATE;
        c.methods.addAll(added);
        return n;
    }

    static MethodNode find(ClassNode c, Handle h) {
        for (MethodNode m : c.methods) if (m.name.equals(h.getName()) && m.desc.equals(h.getDesc())) return m;
        return null;
    }

    /** Método privado comum usado como referência: passa por uma ponte estática. */
    static Handle accessor(ClassNode c, MethodNode t, Handle h, int n, List<MethodNode> added) {
        if (h.getTag() == H_NEWINVOKESPECIAL) throw new IllegalStateException("construtor privado em " + c.name);
        boolean st = (t.access & ACC_STATIC) != 0;
        Type[] args = Type.getArgumentTypes(t.desc);
        Type ret = Type.getReturnType(t.desc);
        List<Type> all = new ArrayList<>();
        if (!st) all.add(Type.getObjectType(c.name));
        all.addAll(Arrays.asList(args));
        String desc = Type.getMethodDescriptor(ret, all.toArray(new Type[0])), name = "ponte$" + n;
        MethodNode m = new MethodNode(ACC_STATIC | ACC_SYNTHETIC, name, desc, null, null);
        int at = 0;
        for (Type x : all) { m.visitVarInsn(x.getOpcode(ILOAD), at); at += x.getSize(); }
        m.visitMethodInsn(st ? INVOKESTATIC : INVOKESPECIAL, c.name, t.name, t.desc, false);
        m.visitInsn(ret.getOpcode(IRETURN));
        added.add(m);
        return new Handle(H_INVOKESTATIC, c.name, name, desc, false);
    }

    static byte[] build(String name, InvokeDynamicInsnNode d, Type sam, Handle h, Type inst) {
        Type[] caps = Type.getArgumentTypes(d.desc);
        ClassWriter w = new ClassWriter(ClassWriter.COMPUTE_MAXS);
        w.visit(V1_8, ACC_FINAL | ACC_SUPER | ACC_SYNTHETIC, name, null, "java/lang/Object", new String[]{Type.getReturnType(d.desc).getInternalName()});
        String init = Type.getMethodDescriptor(Type.VOID_TYPE, caps);
        MethodVisitor m = w.visitMethod(ACC_PRIVATE, "<init>", init, null, null);
        m.visitCode();
        m.visitVarInsn(ALOAD, 0);
        m.visitMethodInsn(INVOKESPECIAL, "java/lang/Object", "<init>", "()V", false);
        for (int i = 0, at = 1; i < caps.length; at += caps[i++].getSize()) {
            w.visitField(ACC_PRIVATE | ACC_FINAL, "f" + i, caps[i].getDescriptor(), null, null).visitEnd();
            m.visitVarInsn(ALOAD, 0);
            m.visitVarInsn(caps[i].getOpcode(ILOAD), at);
            m.visitFieldInsn(PUTFIELD, name, "f" + i, caps[i].getDescriptor());
        }
        end(m, RETURN);
        m = w.visitMethod(ACC_STATIC, "make", d.desc, null, null);
        m.visitCode();
        m.visitTypeInsn(NEW, name);
        m.visitInsn(DUP);
        for (int i = 0, at = 0; i < caps.length; at += caps[i++].getSize()) m.visitVarInsn(caps[i].getOpcode(ILOAD), at);
        m.visitMethodInsn(INVOKESPECIAL, name, "<init>", init, false);
        end(m, ARETURN);

        m = w.visitMethod(ACC_PUBLIC, d.name, sam.getDescriptor(), null, null);
        m.visitCode();
        boolean ctor = h.getTag() == H_NEWINVOKESPECIAL, st = h.getTag() == H_INVOKESTATIC || ctor;
        if (ctor) { m.visitTypeInsn(NEW, h.getOwner()); m.visitInsn(DUP); }
        List<Type> want = new ArrayList<>();
        if (!st) want.add(Type.getObjectType(h.getOwner()));
        want.addAll(Arrays.asList(Type.getArgumentTypes(h.getDesc())));
        int k = 0;
        for (int i = 0; i < caps.length; i++, k++) {
            m.visitVarInsn(ALOAD, 0);
            m.visitFieldInsn(GETFIELD, name, "f" + i, caps[i].getDescriptor());
        }
        Type[] from = sam.getArgumentTypes(), as = inst.getArgumentTypes();
        for (int i = 0, at = 1; i < from.length; at += from[i++].getSize(), k++) {
            m.visitVarInsn(from[i].getOpcode(ILOAD), at);
            if (!as[i].equals(from[i])) m.visitTypeInsn(CHECKCAST, as[i].getInternalName());
            adapt(m, as[i], want.get(k));
        }
        int op = h.getTag() == H_INVOKEINTERFACE ? INVOKEINTERFACE : ctor ? INVOKESPECIAL : st ? INVOKESTATIC : INVOKEVIRTUAL;
        m.visitMethodInsn(op, h.getOwner(), h.getName(), h.getDesc(), h.isInterface());
        Type got = ctor ? Type.getObjectType(h.getOwner()) : Type.getReturnType(h.getDesc()), ret = sam.getReturnType();
        if (ret.getSort() == Type.VOID) {
            if (got.getSize() > 0) m.visitInsn(got.getSize() == 2 ? POP2 : POP);
        } else adapt(m, got, inst.getReturnType().getSort() < Type.ARRAY ? inst.getReturnType() : ret.getSort() < Type.ARRAY ? ret : inst.getReturnType());
        end(m, ret.getOpcode(IRETURN));
        w.visitEnd();
        return w.toByteArray();
    }

    static void end(MethodVisitor m, int op) { m.visitInsn(op); m.visitMaxs(0, 0); m.visitEnd(); }

    static final String[][] BOX = {null, {"Boolean", "boolean"}, {"Character", "char"}, {"Byte", "byte"}, {"Short", "short"}, {"Integer", "int"}, {"Float", "float"}, {"Long", "long"}, {"Double", "double"}};

    static void adapt(MethodVisitor m, Type a, Type b) {
        boolean pa = a.getSort() < Type.ARRAY, pb = b.getSort() < Type.ARRAY;
        if (a.equals(b) || !pa && !pb) return;
        if (pa && pb) throw new IllegalStateException("conversão " + a + " > " + b);
        String[] x = BOX[(pa ? a : b).getSort()];
        String o = "java/lang/" + x[0], p = (pa ? a : b).getDescriptor();
        if (pa) m.visitMethodInsn(INVOKESTATIC, o, "valueOf", "(" + p + ")L" + o + ";", false);
        else m.visitMethodInsn(INVOKEVIRTUAL, o, x[1] + "Value", "()" + p, false);
    }
}
