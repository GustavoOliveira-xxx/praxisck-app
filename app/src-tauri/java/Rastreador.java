// Rastreador do visualizador passo a passo do Praxis CK.
//
// Roda um exemplo interno das aulas sob o depurador oficial do Java (JDI,
// módulo jdk.jdi) e, a cada linha executada, anota a linha, o método, as
// variáveis visíveis e o que o programa imprimiu desde o passo anterior.
// Nada é inventado: cada valor vem da JVM do exemplo, parada naquela linha.
//
// Uso (o app chama; a pasta atual é a das classes compiladas do exemplo):
//   java -cp <pasta do rastreador> Rastreador <classe principal> <máximo de passos>
// A entrada do exemplo (Scanner) chega pelo stdin do rastreador e é repassada.
// Saída: uma linha JSON por passo ({"passo":...}) e uma final ({"fim":...}).

import com.sun.jdi.*;
import com.sun.jdi.connect.*;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class Rastreador {
    static final String[] FORA = { "java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*", "PraxisVisInicio" };
    static PrintStream saida;

    public static void main(String[] a) throws Exception {
        saida = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
        String principal = a[0];
        int max = Integer.parseInt(a[1]);
        byte[] entrada = System.in.readAllBytes();

        LaunchingConnector lc = Bootstrap.virtualMachineManager().defaultConnector();
        Map<String, Connector.Argument> args = lc.defaultArguments();
        // a pasta atual tem as classes do exemplo e o PraxisVisInicio: "-cp ." evita caminhos com espaço
        args.get("main").setValue("PraxisVisInicio " + principal);
        args.get("options").setValue("-cp . -Xmx128m -XX:+UseSerialGC -Xshare:auto -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8 -Dstdin.encoding=UTF-8 -Duser.language=pt -Duser.country=BR");
        VirtualMachine vm = lc.launch(args);
        Process p = vm.process();
        try (OutputStream in = p.getOutputStream()) {
            in.write(entrada);
        } catch (IOException e) {
            // programa que não lê: tudo bem
        }
        InputStream out = p.getInputStream(), err = p.getErrorStream();
        ByteArrayOutputStream pendente = new ByteArrayOutputStream();

        EventRequestManager erm = vm.eventRequestManager();
        ClassPrepareRequest cpr = erm.createClassPrepareRequest();
        cpr.addClassFilter(principal);
        cpr.enable();

        int passos = 0;
        boolean limite = false;
        StepRequest passo = null;
        EventQueue fila = vm.eventQueue();
        laco:
        while (true) {
            EventSet set = fila.remove();
            for (Event ev : set) {
                if (ev instanceof VMDisconnectEvent) break laco;
                if (ev instanceof ClassPrepareEvent cp) {
                    List<com.sun.jdi.Method> mains = cp.referenceType().methodsByName("main");
                    for (com.sun.jdi.Method m : mains) {
                        if (m.isStatic() && m.location() != null) erm.createBreakpointRequest(m.location()).enable();
                    }
                } else if (ev instanceof BreakpointEvent bp && passo == null) {
                    passo = erm.createStepRequest(bp.thread(), StepRequest.STEP_LINE, StepRequest.STEP_INTO);
                    for (String f : FORA) passo.addClassExclusionFilter(f);
                    passo.enable();
                    bp.request().disable();
                    anotar(bp.thread(), bp.location(), out, err, pendente);
                    passos++;
                } else if (ev instanceof StepEvent st) {
                    if (passos >= max) {
                        limite = true;
                        erm.deleteEventRequest(st.request());
                    } else {
                        anotar(st.thread(), st.location(), out, err, pendente);
                        passos++;
                    }
                }
            }
            set.resume();
        }
        // o resto da saída depois do último passo
        drenar(out, pendente);
        drenar(err, pendente);
        p.waitFor();
        byte[] resto = out.readAllBytes();
        pendente.write(resto);
        pendente.write(err.readAllBytes());
        saida.println("{\"fim\":{\"codigo\":" + p.exitValue() + ",\"limite\":" + limite + ",\"passos\":" + passos + ",\"saida\":" + json(pendente.toString(StandardCharsets.UTF_8)) + "}}");
    }

    /** A JVM do exemplo está parada: tudo que ela imprimiu já está no pipe. */
    static void drenar(InputStream s, ByteArrayOutputStream dest) throws IOException {
        byte[] buf = new byte[8192];
        int n;
        while (s.available() > 0 && (n = s.read(buf, 0, Math.min(buf.length, s.available()))) > 0) dest.write(buf, 0, n);
    }

    static void anotar(ThreadReference t, Location loc, InputStream out, InputStream err, ByteArrayOutputStream pendente) throws Exception {
        drenar(out, pendente);
        drenar(err, pendente);
        String impresso = pendente.toString(StandardCharsets.UTF_8);
        pendente.reset();
        StringBuilder vars = new StringBuilder("[");
        int prof = 0;
        try {
            prof = t.frameCount();
            StackFrame f = t.frame(0);
            boolean primeiro = true;
            for (LocalVariable v : f.visibleVariables()) {
                if (v.name().equals("args") && v.typeName().equals("java.lang.String[]")) continue;
                if (!primeiro) vars.append(',');
                primeiro = false;
                vars.append('[').append(json(v.name())).append(',').append(json(simples(v.typeName()))).append(',').append(json(valor(f.getValue(v)))).append(']');
            }
        } catch (AbsentInformationException e) {
            // compilado sem -g: sem variáveis (o app sempre compila com -g)
        }
        vars.append(']');
        saida.println("{\"passo\":{\"linha\":" + loc.lineNumber() + ",\"metodo\":" + json(loc.method().name()) + ",\"profundidade\":" + prof
                + ",\"vars\":" + vars + ",\"saida\":" + json(impresso) + "}}");
    }

    static String simples(String tipo) {
        return tipo.startsWith("java.lang.") ? tipo.substring(10) : tipo;
    }

    static String valor(Value v) {
        if (v == null) return "null";
        if (v instanceof StringReference s) return "\"" + corta(s.value(), 80) + "\"";
        if (v instanceof CharValue c) return "'" + c.value() + "'";
        if (v instanceof PrimitiveValue) return v.toString();
        if (v instanceof ArrayReference arr) {
            int n = arr.length();
            StringBuilder b = new StringBuilder("{");
            for (int i = 0; i < Math.min(n, 12); i++) {
                if (i > 0) b.append(", ");
                b.append(valor(arr.getValue(i)));
            }
            if (n > 12) b.append(", … (").append(n).append(" itens)");
            return b.append('}').toString();
        }
        if (v instanceof ObjectReference o) {
            ReferenceType rt = o.referenceType();
            String nome = rt.name();
            // números e caracteres embrulhados (Integer, Double...) mostram o valor
            if (nome.startsWith("java.lang.") && rt.fieldByName("value") != null && !(rt instanceof ArrayType)) {
                Value interno = o.getValue(rt.fieldByName("value"));
                if (interno instanceof PrimitiveValue) return valor(interno);
            }
            return "(objeto " + simples(nome) + ")";
        }
        return v.toString();
    }

    static String corta(String s, int n) {
        return s.length() <= n ? s : s.substring(0, n) + "…";
    }

    static String json(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"' -> b.append("\\\"");
                case '\\' -> b.append("\\\\");
                case '\n' -> b.append("\\n");
                case '\r' -> b.append("\\r");
                case '\t' -> b.append("\\t");
                default -> {
                    if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
                }
            }
        }
        return b.append('"').toString();
    }
}
