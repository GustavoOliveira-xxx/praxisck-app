// Gera o índice de sugestões do editor a partir do JDK instalado (reflexão).
// Roda uma vez por versão de JDK; a saída (JSON) fica na pasta de dados do app.
import java.lang.reflect.*;
import java.net.URI;
import java.nio.file.*;
import java.util.*;

public class Indice {
    static final String[] PACOTES = {
        "java.lang", "java.util", "java.util.function", "java.util.stream", "java.util.regex",
        "java.util.concurrent", "java.util.concurrent.atomic", "java.io", "java.nio.file", "java.nio.charset",
        "java.time", "java.time.format", "java.time.temporal", "java.math", "java.text", "java.net", "java.util.random",
        "java.nio", "java.security",
        // fora do java.base: "módulo/pacote"
        "java.sql/java.sql", "java.net.http/java.net.http", "java.logging/java.util.logging",
        "java.desktop/javax.swing", "java.desktop/javax.swing.event", "java.desktop/javax.swing.table", "java.desktop/javax.swing.border",
        "java.desktop/java.awt", "java.desktop/java.awt.event", "java.desktop/java.awt.image", "java.desktop/javax.imageio",
    };

    static String simples(Type t) {
        return t.getTypeName().replaceAll("\\b[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*)*\\.(?=[A-Z])", "").replace('$', '.');
    }

    static String esc(String s) {
        StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32) b.append(' ');
            else b.append(c);
        }
        return b.toString();
    }

    static String params(Executable e) {
        Type[] ts = e.getGenericParameterTypes();
        if (ts.length != e.getParameterCount()) ts = e.getParameterTypes();
        StringJoiner j = new StringJoiner(", ");
        for (int i = 0; i < ts.length; i++) {
            String s = simples(ts[i]);
            if (e.isVarArgs() && i == ts.length - 1 && s.endsWith("[]")) s = s.substring(0, s.length() - 2) + "...";
            j.add(s);
        }
        return j.toString();
    }

    public static void main(String[] args) throws Exception {
        FileSystem fs = FileSystems.getFileSystem(URI.create("jrt:/"));
        StringBuilder sb = new StringBuilder("{\"v\":\"").append(esc(System.getProperty("java.version"))).append("\",\"c\":[");
        boolean primeira = true;
        for (String spec : PACOTES) {
            String mod = spec.contains("/") ? spec.substring(0, spec.indexOf('/')) : "java.base";
            String p = spec.contains("/") ? spec.substring(spec.indexOf('/') + 1) : spec;
            Path dir = fs.getPath("/modules/" + mod + "/" + p.replace('.', '/'));
            if (!Files.isDirectory(dir)) continue;
            List<String> nomes = new ArrayList<>();
            try (DirectoryStream<Path> ds = Files.newDirectoryStream(dir, "*.class")) {
                for (Path f : ds) {
                    String n = f.getFileName().toString();
                    if (!n.contains("$") && !n.equals("package-info.class") && !n.equals("module-info.class")) nomes.add(n.substring(0, n.length() - 6));
                }
            }
            Collections.sort(nomes);
            for (String n : nomes) {
                Class<?> c;
                try { c = Class.forName(p + "." + n, false, ClassLoader.getSystemClassLoader()); } catch (Throwable t) { continue; }
                if (!Modifier.isPublic(c.getModifiers()) || c.isAnnotationPresent(Deprecated.class) || c.isAnnotation()) continue;
                String tipo = c.isInterface() ? "i" : c.isEnum() ? "e" : (c.getSuperclass() != null && c.getSuperclass().getName().equals("java.lang.Record")) ? "r" : "c";
                StringJoiner g = new StringJoiner(",");
                for (TypeVariable<?> tv : c.getTypeParameters()) g.add(tv.getName());
                sb.append(primeira ? "" : ",").append("{\"n\":\"").append(n).append("\",\"p\":\"").append(p).append("\",\"k\":\"").append(tipo).append("\",\"g\":\"").append(g).append("\",\"m\":[");
                primeira = false;
                Set<String> vistos = new HashSet<>();
                boolean pm = true;
                try {
                    Method[] ms = c.getMethods();
                    Arrays.sort(ms, Comparator.comparing(Method::getName));
                    for (Method m : ms) {
                        if (m.isSynthetic() || m.isBridge() || m.isAnnotationPresent(Deprecated.class)) continue;
                        String nome = m.getName();
                        if (nome.equals("wait") || nome.equals("notify") || nome.equals("notifyAll")) continue;
                        String ps = params(m);
                        if (!vistos.add(nome + "(" + ps)) continue;
                        sb.append(pm ? "" : ",").append("[\"").append(nome).append("\",\"").append(esc(simples(m.getGenericReturnType()))).append("\",\"").append(esc(ps)).append("\",").append(Modifier.isStatic(m.getModifiers()) ? 1 : 0).append("]");
                        pm = false;
                    }
                } catch (Throwable t) { /* classe sem métodos acessíveis */ }
                sb.append("],\"f\":[");
                boolean pf = true;
                try {
                    for (Field f : c.getFields()) {
                        if (f.isAnnotationPresent(Deprecated.class)) continue;
                        sb.append(pf ? "" : ",").append("[\"").append(f.getName()).append("\",\"").append(esc(simples(f.getGenericType()))).append("\",").append(Modifier.isStatic(f.getModifiers()) ? 1 : 0).append("]");
                        pf = false;
                    }
                } catch (Throwable t) { }
                sb.append("],\"k2\":[");
                boolean pk = true;
                try {
                    if (!c.isInterface() && !Modifier.isAbstract(c.getModifiers())) {
                        for (Constructor<?> k : c.getConstructors()) {
                            if (k.isAnnotationPresent(Deprecated.class)) continue;
                            sb.append(pk ? "" : ",").append("\"").append(esc(params(k))).append("\"");
                            pk = false;
                        }
                    }
                } catch (Throwable t) { }
                sb.append("]}");
            }
        }
        sb.append("]}");
        System.out.print(sb);
    }
}
