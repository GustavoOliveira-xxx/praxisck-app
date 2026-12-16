import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Scanner;

/**
 * Cliente de API: consulta um CEP no ViaCEP (serviço público e gratuito).
 *
 * Toda conversa com uma API tem 3 passos:
 *   1. montar o pedido (método GET + endereço),
 *   2. enviar e esperar a resposta,
 *   3. olhar o status (200 = deu certo) e ler o corpo, que vem em JSON.
 */
public class Main {

    public static void main(String[] args) throws Exception {
        Scanner entrada = new Scanner(System.in);
        System.out.print("Digite um CEP (só números): ");
        String cep = entrada.nextLine().replaceAll("\\D", "");
        if (cep.length() != 8) {
            System.out.println("O CEP precisa ter 8 dígitos.");
            return;
        }

        // 1. o pedido
        HttpClient cliente = HttpClient.newHttpClient();
        HttpRequest pedido = HttpRequest.newBuilder()
                .uri(URI.create("https://viacep.com.br/ws/" + cep + "/json/"))
                .GET()
                .build();

        // 2. envia e espera
        HttpResponse<String> resposta = cliente.send(pedido, HttpResponse.BodyHandlers.ofString());

        // 3. confere o status e lê o JSON
        System.out.println("Status: " + resposta.statusCode());
        String json = resposta.body();
        if (resposta.statusCode() != 200 || json.contains("\"erro\"")) {
            System.out.println("CEP não encontrado.");
            return;
        }
        System.out.println("Rua:    " + campo(json, "logradouro"));
        System.out.println("Bairro: " + campo(json, "bairro"));
        System.out.println("Cidade: " + campo(json, "localidade") + " - " + campo(json, "uf"));
    }

    /**
     * Pega o valor de um campo de texto num JSON simples, sem biblioteca.
     * Em projetos maiores use uma biblioteca de JSON (Gson ou Jackson).
     */
    static String campo(String json, String nome) {
        String chave = "\"" + nome + "\":";
        int i = json.indexOf(chave);
        if (i < 0) {
            return "";
        }
        int inicio = json.indexOf('"', i + chave.length()) + 1;
        int fim = json.indexOf('"', inicio);
        return json.substring(inicio, fim);
    }
}
