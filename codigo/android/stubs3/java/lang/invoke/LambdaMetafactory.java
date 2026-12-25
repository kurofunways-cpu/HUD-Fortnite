package java.lang.invoke;

/** Só para o compilador; o Desugar troca as lambdas antes de ir para o celular. */
public final class LambdaMetafactory {
    public static CallSite metafactory(MethodHandles.Lookup l, String n, MethodType a, MethodType b, MethodHandle c, MethodType d) { return null; }
    public static CallSite altMetafactory(MethodHandles.Lookup l, String n, MethodType a, Object... b) { return null; }
}
