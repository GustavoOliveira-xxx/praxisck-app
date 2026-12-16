// Exemplo: quem está rodando o seu programa?
public class Main {
    public static void main(String[] args) {
        System.out.println("Olá! Quem me executa é a JVM.");
        // Estas informações vêm da própria JVM em tempo de execução
        System.out.println("Versão do Java: " + System.getProperty("java.version"));
        System.out.println("Sistema: " + System.getProperty("os.name"));
    }
}
