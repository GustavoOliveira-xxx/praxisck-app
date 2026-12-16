public class Main {
    public static void main(String[] args) {
        String produto = "Teclado";
        int quantidade = 2;
        double preco = 149.9;

        System.out.println("Pedido:");                       // pula linha
        System.out.print("Produto: ");                       // fica na linha
        System.out.println(produto);
        System.out.println("Quantidade: " + quantidade);     // + junta texto e número
        System.out.println("Ela disse \"compra!\"\tok");     // escapes: aspas e tab
        System.out.printf("Total: R$ %.2f%n", quantidade * preco); // vírgula em pt-BR
    }
}
