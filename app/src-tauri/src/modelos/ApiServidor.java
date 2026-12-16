import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Minha primeira API, só com o Java (sem framework).
 *
 * Clique em Executar e teste na aba "Requisições", lá embaixo:
 *   GET  http://localhost:8080/ola
 *   GET  http://localhost:8080/tarefas
 *   POST http://localhost:8080/tarefas    (corpo: estudar Java)
 * Para desligar a API, clique em Cancelar.
 */
public class Main {

    static List<String> tarefas = new ArrayList<>();

    public static void main(String[] args) throws IOException {
        // 127.0.0.1 = só o seu PC enxerga a API
        HttpServer servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 8080), 0);
        servidor.createContext("/ola", Main::ola);
        servidor.createContext("/tarefas", Main::tarefas);
        servidor.start();
        System.out.println("API no ar em http://localhost:8080 (Cancelar desliga)");
    }

    static void ola(HttpExchange troca) throws IOException {
        responder(troca, 200, "{\"mensagem\": \"Olá! Sua API respondeu.\"}");
    }

    static void tarefas(HttpExchange troca) throws IOException {
        String metodo = troca.getRequestMethod();
        System.out.println(metodo + " /tarefas");
        if (metodo.equals("GET")) {
            StringBuilder json = new StringBuilder("[");
            for (int i = 0; i < tarefas.size(); i++) {
                if (i > 0) {
                    json.append(", ");
                }
                json.append("\"").append(tarefas.get(i)).append("\"");
            }
            responder(troca, 200, json.append("]").toString());
        } else if (metodo.equals("POST")) {
            String corpo = new String(troca.getRequestBody().readAllBytes(), StandardCharsets.UTF_8).trim();
            if (corpo.isEmpty()) {
                responder(troca, 400, "{\"erro\": \"mande o texto da tarefa no corpo\"}");
                return;
            }
            tarefas.add(corpo.replace("\"", "'"));
            responder(troca, 201, "{\"total\": " + tarefas.size() + "}");
        } else {
            responder(troca, 405, "{\"erro\": \"use GET ou POST\"}");
        }
    }

    /** Manda a resposta: status HTTP + corpo em JSON. */
    static void responder(HttpExchange troca, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        troca.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        troca.sendResponseHeaders(status, bytes.length);
        try (OutputStream saida = troca.getResponseBody()) {
            saida.write(bytes);
        }
    }
}
